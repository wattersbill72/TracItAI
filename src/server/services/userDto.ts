export interface PublicUser {
  id: string
  name: string
  email: string
  role: 'admin' | 'user'
}

export function toPublicUser(u: PublicUser): PublicUser {
  return { id: u.id, name: u.name, email: u.email, role: u.role }
}
