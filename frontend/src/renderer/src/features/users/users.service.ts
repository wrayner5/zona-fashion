import api from '../../services/http/api'
import type { AuthUser } from '../auth/auth.types'

import type {
  UserCreatePayload,
  UserListResponse,
  UserUpdatePayload,
  UsersFilters
} from './users.types'

export async function listUsers(
  filters: UsersFilters = {}
): Promise<UserListResponse> {
  const response = await api.get<UserListResponse>('/users', {
    params: filters
  })

  return response.data
}

export async function getUser(
  userId: number
): Promise<AuthUser> {
  const response = await api.get<AuthUser>(`/users/${userId}`)
  return response.data
}

export async function createUser(
  payload: UserCreatePayload
): Promise<AuthUser> {
  const response = await api.post<AuthUser>('/users', payload)
  return response.data
}

export async function updateUser(
  userId: number,
  payload: UserUpdatePayload
): Promise<AuthUser> {
  const response = await api.patch<AuthUser>(
    `/users/${userId}`,
    payload
  )

  return response.data
}

export async function updateUserStatus(
  userId: number,
  isActive: boolean
): Promise<AuthUser> {
  const response = await api.patch<AuthUser>(
    `/users/${userId}/status`,
    { is_active: isActive }
  )

  return response.data
}

export async function updateUserPassword(
  userId: number,
  newPassword: string
): Promise<void> {
  await api.patch(
    `/users/${userId}/password`,
    { new_password: newPassword }
  )
}