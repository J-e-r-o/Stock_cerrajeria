import { Alert, Button, CircularProgress } from '@mui/material'
import { useMutation, useQuery } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link as RouterLink, useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '../api'
import { logout } from '../auth'
import AuthCard from '../AuthCard'
import NewPasswordFields from '../NewPasswordFields'

export default function Restablecer() {
  const navigate = useNavigate()
  const token = useLocation().hash.slice(1)
  const link = useQuery({
    queryKey: ['enlace', token],
    queryFn: async () => {
      if (!token) throw new ApiError('El enlace está incompleto. Abrilo de nuevo desde el correo.', 400)
      await api<void>('/api/v1/auth/check-link', { method: 'POST', body: JSON.stringify({ token }) })
      return true
    },
    retry: false,
    refetchOnWindowFocus: false,
  })
  const save = useMutation({
    mutationFn: (password: FormDataEntryValue | null) => api<void>('/api/v1/auth/reset-password', {
      method: 'POST', body: JSON.stringify({ token, password }),
    }),
    onSuccess: () => {
      // Whoever was logged in on this browser may be someone else
      logout()
      navigate('/login', { replace: true, state: { passwordChanged: true } })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate(new FormData(event.currentTarget).get('password'))
  }

  const error = link.error ?? save.error
  return (
    <AuthCard title="Elegí tu contraseña" onSubmit={submit}>
      {error && (
        <Alert severity="error">
          {error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor. Probá de nuevo.'}
        </Alert>
      )}
      {link.isPending && <CircularProgress sx={{ alignSelf: 'center' }} />}
      {link.isSuccess && (
        <>
          <NewPasswordFields />
          <Button type="submit" variant="contained" size="large" loading={save.isPending} fullWidth>Guardar</Button>
        </>
      )}
      {error instanceof ApiError && (
        <Button component={RouterLink} to="/olvide" variant={link.isError ? 'contained' : 'text'} size="large" fullWidth>
          Pedir otro enlace
        </Button>
      )}
    </AuthCard>
  )
}
