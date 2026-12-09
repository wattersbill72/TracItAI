// Kept separate from auth.ts so tokenService can import it without a circular dependency.
export type AuthErrorCode =
  | 'TOKEN_MISSING'
  | 'TOKEN_INVALID'
  | 'TOKEN_EXPIRED'
  | 'INSUFFICIENT_ROLE'
  | 'REFRESH_TOKEN_INVALID'
  | 'REFRESH_TOKEN_EXPIRED'

const MESSAGES: Record<AuthErrorCode, string> = {
  TOKEN_MISSING: 'Authentication required',
  TOKEN_INVALID: 'Invalid token',
  TOKEN_EXPIRED: 'Token expired',
  INSUFFICIENT_ROLE: 'Insufficient permissions',
  REFRESH_TOKEN_INVALID: 'Invalid refresh token',
  REFRESH_TOKEN_EXPIRED: 'Refresh token expired',
}

export class AuthError extends Error {
  readonly status: number
  constructor(public readonly code: AuthErrorCode) {
    super(MESSAGES[code])
    this.status = code === 'INSUFFICIENT_ROLE' ? 403 : 401
  }
}
