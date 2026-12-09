import type { VercelRequest, VercelResponse } from '@vercel/node'
import jwt from 'jsonwebtoken'
import { env } from '../../lib/env'
import { AuthError } from './authError'
import { recordEvent } from '../services/telemetryService'
import { createRefreshToken, newRawRefreshToken } from '../services/tokenService'

export const ACCESS_TOKEN_TTL = '15m'
export const REFRESH_COOKIE_NAME = 'tracitai_refresh'
const REFRESH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30

export { AuthError } from './authError'
export type { AuthErrorCode } from './authError'

export function sendAuthError(res: VercelResponse, err: AuthError): void {
  res.status(err.status).json({ error: err.message, code: err.code })
}

export interface JWTPayload {
  sub: string
  role: 'admin' | 'user'
  iat: number
  exp: number
}

export type AuthedRequest = VercelRequest & {
  user: { id: string; role: 'admin' | 'user' }
}
export type AuthedHandler = (req: AuthedRequest, res: VercelResponse) => Promise<unknown> | unknown
type VercelHandler = (req: VercelRequest, res: VercelResponse) => Promise<void>

/** Issues an access JWT and a new persisted refresh token (raw value goes only in the cookie). */
export async function generateTokens(
  userId: string,
  role: 'admin' | 'user',
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = jwt.sign({ role }, env.JWT_SECRET, {
    subject: userId,
    expiresIn: ACCESS_TOKEN_TTL,
    algorithm: 'HS256',
  })
  const refreshToken = newRawRefreshToken()
  await createRefreshToken(userId, refreshToken)
  return { accessToken, refreshToken }
}

export function validateJWT(token: string): JWTPayload {
  try {
    const p = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] })
    if (
      typeof p === 'string' ||
      typeof p.sub !== 'string' ||
      (p.role !== 'admin' && p.role !== 'user')
    ) {
      throw new AuthError('TOKEN_INVALID')
    }
    return p as JWTPayload
  } catch (e) {
    if (e instanceof AuthError) throw e
    throw new AuthError(e instanceof jwt.TokenExpiredError ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID')
  }
}

function extractToken(req: VercelRequest): string | null {
  const auth = req.headers.authorization
  return auth?.startsWith('Bearer ') ? auth.slice(7) || null : null
}

export function withAuth(handler: AuthedHandler): VercelHandler {
  return async (req, res) => {
    try {
      const token = extractToken(req)
      if (!token) throw new AuthError('TOKEN_MISSING')
      const payload = validateJWT(token)
      const authed = req as AuthedRequest
      authed.user = { id: payload.sub, role: payload.role }
      await handler(authed, res)
    } catch (e) {
      if (e instanceof AuthError) return sendAuthError(res, e)
      await recordEvent({
        eventType: 'api.error',
        userId: (req as Partial<AuthedRequest>).user?.id ?? null,
        properties: { path: (req.url ?? '').split('?')[0], code: 'INTERNAL_ERROR' },
      })
      if (!res.headersSent) res.status(500).json({ error: 'Internal error', code: 'INTERNAL_ERROR' })
    }
  }
}

export function withAdmin(handler: AuthedHandler): VercelHandler {
  return withAuth(async (req, res) => {
    if (req.user.role !== 'admin') throw new AuthError('INSUFFICIENT_ROLE')
    return handler(req, res)
  })
}

function appendSetCookie(res: VercelResponse, value: string): void {
  const existing = res.getHeader('Set-Cookie')
  const list = Array.isArray(existing) ? existing : existing ? [String(existing)] : []
  res.setHeader('Set-Cookie', [...list, value])
}

const COOKIE_ATTRS = 'HttpOnly; Secure; SameSite=Strict; Path=/api/auth'

export function setRefreshCookie(res: VercelResponse, token: string): void {
  appendSetCookie(
    res,
    `${REFRESH_COOKIE_NAME}=${encodeURIComponent(token)}; ${COOKIE_ATTRS}; Max-Age=${REFRESH_COOKIE_MAX_AGE}`,
  )
}

export function clearRefreshCookie(res: VercelResponse): void {
  appendSetCookie(res, `${REFRESH_COOKIE_NAME}=; ${COOKIE_ATTRS}; Max-Age=0`)
}

export function getRefreshCookie(req: VercelRequest): string | null {
  const header = req.headers.cookie
  if (!header) return null
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === REFRESH_COOKIE_NAME) return decodeURIComponent(rest.join('=')) || null
  }
  return null
}
