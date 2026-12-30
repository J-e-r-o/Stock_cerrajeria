import { Alert, Box, Button, Link } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import AuthCard from '../AuthCard'
import { getSession, login, saveSession, type Session } from '../auth'
import CampoTexto from '../CampoTexto'
import GoogleOption from '../GoogleOption'
import PasswordToggle from '../PasswordToggle'
import { useSetup } from '../useSetup'

// The dashboard shows the full screen logo while it loads
const ENTERING = { entering: true }

export default function Login() {
  const navigate = useNavigate()
  const { state, search } = useLocation()
  const { passwordChanged, accountCreated } = state ?? {}
  const needsSetup = useSetup()
  const [showPassword, setShowPassword] = useState(false)
  const mutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => login(email, password),
    onMutate: () => { google.reset() },
    onSuccess: () => navigate('/', { replace: true, state: ENTERING }),
  })
  const google = useMutation({
    mutationFn: (credential: string) => api<Session>('/api/v1/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
    onMutate: () => { mutation.reset() },
    onSuccess: (session) => {
      saveSession(session)
      navigate('/', { replace: true, state: ENTERING })
    },
  })
  const error = mutation.error ?? google.error

  if (getSession()) return <Navigate to="/" replace state={ENTERING} />

  if (needsSetup) return <Navigate to="/configurar" replace />

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    mutation.mutate({ email: String(form.get('email')), password: String(form.get('password')) })
  }

  return (
    <AuthCard title="Ingresar" onSubmit={handleSubmit}>
      {search === '?vencida' && !error && <Alert severity="info">Su sesión venció. Ingrese de nuevo para continuar.</Alert>}
      {passwordChanged && !error && <Alert severity="success">Contraseña guardada. Ya puede ingresar.</Alert>}
      {accountCreated && !error && <Alert severity="success">Email confirmado. Ya puede ingresar.</Alert>}
      {error && <Alert severity="error">{error.message}</Alert>}

      <CampoTexto
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="username"
        required
        autoFocus
        fullWidth
      />
      <CampoTexto
        id="password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        label="Contraseña"
        autoComplete="current-password"
        required
        fullWidth
        slotProps={{
          input: {
            endAdornment: <PasswordToggle show={showPassword} onToggle={() => setShowPassword((v) => !v)} />,
          },
        }}
      />
      <Button type="submit" variant="contained" size="large" loading={mutation.isPending} fullWidth>
        Ingresar
      </Button>
      <Box sx={{ textAlign: 'center' }}>
        <Link component={RouterLink} to="/olvide" variant="body2">¿Olvidó su contraseña?</Link>
        <GoogleOption onCredential={google.mutate} />
      </Box>
    </AuthCard>
  )
}
