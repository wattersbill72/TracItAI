import type { VercelRequest, VercelResponse } from '@vercel/node'
import { clearRefreshCookie, getRefreshCookie } from '../../src/server/middleware/auth'
import { revokeRefreshToken } from '../../src/server/services/tokenService'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST')
    return res.status(405).json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' })

  try {
    const token = getRefreshCookie(req)
    if (token) await revokeRefreshToken(token)
  } catch {
    // Logout always succeeds from the client's view; the cookie is cleared regardless.
  }
  clearRefreshCookie(res)
  return res.status(200).json({ success: true })
}
