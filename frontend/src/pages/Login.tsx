import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import { Alert, Box, Button, Collapse, Divider, IconButton, InputAdornment, Link, Stack, TextField } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import AuthCard from '../AuthCard'
import { getSession, login, saveSession, type Session } from '../auth'
import GoogleButton from '../GoogleButton'
import { useGoogle } from '../useGoogle'

// The dashboard shows the full screen logo while it loads
const ENTERING = { entering: true }

export default function Login() {
  const navigate = useNavigate()
  const passwordChanged = useLocation().state?.passwordChanged
  const [showPassword, setShowPassword] = useState(false)
  const mutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => login(email, password),
    onMutate: () => { google.reset() },
    onSuccess: () => navigate('/', { replace: true, state: ENTERING }),
  })
  const clientId = useGoogle()
  // Coming back from /olvide it is already there, and appears together with the card
  const [late] = useState(!clientId)
  const google = useMutation({
    mutationFn: (credential: string) => api<Session>('/api/v1/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
    onMutate: () => { mutation.reset() },
    onSuccess: ({ token, name, email, google }) => {
      saveSession({ token, name, email, google })
      navigate('/', { replace: true, state: ENTERING })
    },
  })
  const error = mutation.error ?? google.error

  if (getSession()) return <Navigate to="/" replace state={ENTERING} />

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
                  sx={{ opacity: 0.7, '&:hover, &:focus-visible': { opacity: 1 } }}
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
      <Box sx={{ textAlign: 'center' }}>
        <Link component={RouterLink} to="/olvide" variant="body2">¿Olvidaste tu contraseña?</Link>
        {/* Google arrives late: the card grows smoothly instead of jumping */}
        <Collapse in={!!clientId} sx={{ '@media (prefers-reduced-motion: reduce)': { transition: 'none !important' } }}>
          {clientId && (
            <Stack spacing={3} sx={{ pt: 3, ...(late && { animation: 'aparecer 300ms ease-out 150ms backwards' }) }}>
              <Divider>o</Divider>
              <GoogleButton clientId={clientId} onCredential={google.mutate} />
            </Stack>
          )}
        </Collapse>
      </Box>
    </AuthCard>
  )
}
