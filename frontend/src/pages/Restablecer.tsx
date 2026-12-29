import { Alert, Box, Button, CircularProgress } from '@mui/material'
import { useMutation, useQuery } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '../api'
import { logout, saveSession, type Session } from '../auth'
import AuthCard from '../AuthCard'
import GoogleOption from '../GoogleOption'
import NewPasswordFields from '../NewPasswordFields'

/** From the invitation or from the mail to recover the password. Only the first one also accepts Google. */
export default function Restablecer() {
  const navigate = useNavigate()
  const token = useLocation().hash.slice(1)
  const link = useQuery({
    queryKey: ['enlace', token],
    queryFn: async () => {
      if (!token) throw new ApiError('El enlace está incompleto. Ábralo de nuevo desde el correo.', 400)
      return api<{ invitation: boolean }>('/api/v1/auth/check-link', { method: 'POST', body: JSON.stringify({ token }) })
    },
    retry: false,
    refetchOnWindowFocus: false,
  })
  const save = useMutation({
    mutationFn: (password: FormDataEntryValue | null) => api<void>('/api/v1/auth/reset-password', {
      method: 'POST', body: JSON.stringify({ token, password }),
    }),
    onMutate: () => { google.reset() },
    onSuccess: () => {
      // Whoever was logged in on this browser may be someone else
      logout()
      navigate('/login', { replace: true, state: { passwordChanged: true } })
    },
  })

  const google = useMutation({
    mutationFn: (credential: string) => api<Session>('/api/v1/auth/accept-google', {
      method: 'POST', body: JSON.stringify({ token, credential }),
    }),
    onMutate: () => { save.reset() },
    onSuccess: (session) => {
      saveSession(session)
      navigate('/', { replace: true, state: { entering: true } })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate(new FormData(event.currentTarget).get('password'))
  }

  const error = link.error ?? save.error ?? google.error
  return (
    <AuthCard title={link.isPending ? 'Cargando…' : link.data?.invitation ? 'Activar cuenta' : 'Elegir contraseña'} onSubmit={submit}>
      {error && (
        <Alert severity="error">
          {error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor. Intente de nuevo.'}
        </Alert>
      )}
      {link.isPending && <CircularProgress sx={{ alignSelf: 'center' }} />}
      {link.isSuccess && (
        <>
          <NewPasswordFields />
          <Box>
            <Button type="submit" variant="contained" size="large" loading={save.isPending || google.isPending} fullWidth>Guardar</Button>
            {link.data.invitation && <GoogleOption onCredential={google.mutate} />}
          </Box>
        </>
      )}
      {error instanceof ApiError && (
        <Button component={RouterLink} to="/olvide" variant={link.isError ? 'contained' : 'text'} size="large" fullWidth>
          Solicitar otro enlace
        </Button>
      )}
    </AuthCard>
  )
}
