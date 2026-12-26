import { getSession, logout } from './auth'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export const API = import.meta.env.VITE_API_URL ?? ''

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSession()
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (session?.token) headers.set('Authorization', `Bearer ${session.token}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${API}${path}`, { ...init, headers })
  if (!response.ok) {
    if (response.status === 401) {
      logout()
      window.location.assign('/login')
    }
    let message = `No se pudo completar la operación (error ${response.status})`
    try {
      const body = await response.json()
      message = body.details ? Object.entries(body.details).map(([field, error]) => `${field}: ${error}`).join('. ') : body.error ?? message
    } catch {
      // Keep status-based fallback.
    }
    throw new ApiError(message, response.status)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}
