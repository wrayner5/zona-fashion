import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1',
  timeout: 12_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
})

// El token vive en memoria; no se guarda en localStorage ni en archivos accesibles al renderer.
let accessToken: string | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token
}

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

export default api
