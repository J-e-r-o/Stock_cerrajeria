export type Session = { token: string; name: string; email: string; google: boolean }

const KEY = 'session'

export function getSession(): Session | null {
  const raw = localStorage.getItem(KEY)
  return raw ? JSON.parse(raw) : null
}

export function saveSession(session: Session) {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export function logout() {
  localStorage.removeItem(KEY)
}

const API = import.meta.env.VITE_API_URL ?? ''
const OFFLINE = 'No se pudo conectar con el servidor'

export async function login(email: string, password: string): Promise<Session> {
  const res = await fetch(`${API}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).catch(() => {
    throw new Error(OFFLINE)
  })
  if (res.status === 429) throw new Error('Demasiados intentos. Probá de nuevo en 15 minutos.')
  if (!res.ok) {
    throw new Error(res.status < 500 ? 'Email o contraseña incorrectos' : OFFLINE)
  }
  const { token, name, google } = await res.json().catch(() => {
    throw new Error(OFFLINE)
  })
  const session = { token, name, email, google }
  saveSession(session)
  return session
}
