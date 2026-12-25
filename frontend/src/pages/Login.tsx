import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import { Alert, Button, Divider, IconButton, InputAdornment, Link, TextField } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import AuthCard from '../AuthCard'
import { getSession, login, saveSession, type Session } from '../auth'
import GoogleButton from '../GoogleButton'
import { useGoogle } from '../useGoogle'

export default function Login() {
  const navigate = useNavigate()
  const passwordChanged = useLocation().state?.passwordChanged
  const [showPassword, setShowPassword] = useState(false)
  const mutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => login(email, password),
    onMutate: () => { google.reset() },
    onSuccess: () => navigate('/', { replace: true }),
  })
  const clientId = useGoogle()
  const google = useMutation({
    mutationFn: (credential: string) => api<Session>('/api/v1/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
    onMutate: () => { mutation.reset() },
    onSuccess: ({ token, name, email, google }) => {
      saveSession({ token, name, email, google })
      navigate('/', { replace: true })
    },
  })
  const error = mutation.error ?? google.error

  if (getSession()) return <Navigate to="/" replace />

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    mutation.mutate({ email: String(form.get('email')), password: String(form.get('password')) })
  }

  return (
    <AuthCard title="Ingresar" onSubmit={handleSubmit}>
      {passwordChanged && !error && <Alert severity="success">Contraseña guardada. Ya podés ingresar.</Alert>}
      {error && <Alert severity="error">{error.message}</Alert>}

      <TextField
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="username"
        required
        autoFocus
        fullWidth
      />
      <TextField
        id="password"
        name="password"
        type={showPassword ? 'text' : 'password'}
        label="Contraseña"
        autoComplete="current-password"
        required
        fullWidth
        slotProps={{
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  edge="end"
                >
                  {showPassword ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Button type="submit" variant="contained" size="large" loading={mutation.isPending} fullWidth>
        Ingresar
      </Button>
      <Link component={RouterLink} to="/olvide" variant="body2" sx={{ textAlign: 'center' }}>¿Olvidaste tu contraseña?</Link>
      {clientId && (
        <>
          <Divider>o</Divider>
          <GoogleButton clientId={clientId} onCredential={google.mutate} />
        </>
      )}
    </AuthCard>
  )
}
