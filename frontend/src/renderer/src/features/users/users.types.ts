import type { AuthUser, UserRole } from '../auth/auth.types'

export interface UsersFilters {
  search?: string
  role?: UserRole
  is_active?: boolean
  offset?: number
  limit?: number
}

export interface UserListResponse {
  items: AuthUser[]
  total: number
  offset: number
  limit: number
}

export interface UserCreatePayload {
  username: string
  full_name: string
  password: string
  role: UserRole
}

export interface UserUpdatePayload {
  username?: string
  full_name?: string
  role?: UserRole
}

export interface UserPasswordUpdatePayload {
  new_password: string
}