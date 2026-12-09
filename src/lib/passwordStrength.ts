export type Strength = 'weak' | 'fair' | 'strong'

export function passwordStrength(pw: string): Strength {
  if (pw.length < 8) return 'weak'
  const upper = /[A-Z]/.test(pw)
  const lower = /[a-z]/.test(pw)
  const number = /[0-9]/.test(pw)
  const symbol = /[^A-Za-z0-9]/.test(pw)
  if (pw.length >= 10 && upper && lower && number && symbol) return 'strong'
  if (number || (upper && lower)) return 'fair'
  return 'weak'
}
