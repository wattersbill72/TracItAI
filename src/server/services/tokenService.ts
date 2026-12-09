import { createHash, randomBytes, randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { and, eq, isNull } from 'drizzle-orm'
import { db } from '../db'
import { refreshTokens, users } from '../db/schema'
import { AuthError } from '../middleware/authError'

export const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000
const BCRYPT_COST = 10
const REUSE_GRACE_MS = 10_000

/** Random URL-safe token (invites, password resets). Store only its sha256Hex. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url')
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

/** Raw refresh token: `<rowId>.<secret>`. */
export function newRawRefreshToken(): string {
  return `${randomUUID()}.${randomBytes(32).toString('base64url')}`
}

function parseRaw(rawToken: string): { id: string; secret: string } | null {
  const i = rawToken.indexOf('.')
  if (i !== 36) return null
  return { id: rawToken.slice(0, i), secret: rawToken.slice(i + 1) }
}

export async function createRefreshToken(userId: string, rawToken: string): Promise<void> {
  const parsed = parseRaw(rawToken)
  if (!parsed) throw new Error('Malformed refresh token')
  await db.insert(refreshTokens).values({
    id: parsed.id,
    userId,
    tokenHash: await bcrypt.hash(parsed.secret, BCRYPT_COST),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
  })
}

/** Revokes one token if the raw value is valid. Silent no-op otherwise. */
export async function revokeRefreshToken(rawToken: string): Promise<void> {
  const parsed = parseRaw(rawToken)
  if (!parsed) return
  const [row] = await db
    .select({ tokenHash: refreshTokens.tokenHash })
    .from(refreshTokens)
    .where(eq(refreshTokens.id, parsed.id))
    .limit(1)
  if (!row || !(await bcrypt.compare(parsed.secret, row.tokenHash))) return
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.id, parsed.id), isNull(refreshTokens.revokedAt)))
}

export async function revokeAllUserTokens(userId: string): Promise<void> {
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)))
}

/** Validates the token and revokes it. Caller issues the replacement via generateTokens. */
export async function validateAndRotateRefreshToken(
  rawToken: string,
): Promise<{ userId: string; role: 'admin' | 'user' }> {
  const invalid = new AuthError('REFRESH_TOKEN_INVALID')
  const parsed = parseRaw(rawToken)
  if (!parsed) throw invalid

  const [row] = await db
    .select({
      id: refreshTokens.id,
      userId: refreshTokens.userId,
      tokenHash: refreshTokens.tokenHash,
      expiresAt: refreshTokens.expiresAt,
      revokedAt: refreshTokens.revokedAt,
      role: users.role,
      isActive: users.isActive,
    })
    .from(refreshTokens)
    .innerJoin(users, eq(users.id, refreshTokens.userId))
    .where(eq(refreshTokens.id, parsed.id))
    .limit(1)
  if (!row || !(await bcrypt.compare(parsed.secret, row.tokenHash))) throw invalid

  if (row.revokedAt) {
    // Rotated token presented again: treat as theft, end all sessions. The grace window
    // lets concurrent refreshes (two tabs, StrictMode) fail without logging the user out.
    if (Date.now() - row.revokedAt.getTime() > REUSE_GRACE_MS) await revokeAllUserTokens(row.userId)
    throw invalid
  }
  if (row.expiresAt.getTime() <= Date.now()) throw new AuthError('REFRESH_TOKEN_EXPIRED')
  if (!row.isActive) throw invalid

  const revoked = await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.id, row.id), isNull(refreshTokens.revokedAt)))
    .returning({ id: refreshTokens.id })
  if (revoked.length === 0) throw invalid // lost a concurrent rotation race

  return { userId: row.userId, role: row.role }
}
