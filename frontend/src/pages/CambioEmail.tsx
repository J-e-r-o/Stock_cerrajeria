import { Alert, Button, Link, Typography } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link as RouterLink, useLocation } from 'react-router'
import { api, ApiError } from '../api'
import { logout } from '../auth'
import AuthCard from '../AuthCard'

/** Where the two links of an email change lead. With a button: mail programs open the links by themselves to check them. */
export default function CambioEmail({ cancel = false }: { cancel?: boolean }) {
  const token = useLocation().hash.slice(1)
  const send = useMutation({
    mutationFn: () => api<void>(`/api/v1/auth/${cancel ? 'cancel' : 'confirm'}-email`, { method: 'POST', body: JSON.stringify({ token }) }),
    // The sessions opened with the previous email stop working
    onSuccess: () => { if (!cancel) logout() },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send.mutate()
  }

  return (
    <AuthCard title={cancel ? 'Cancelar cambio de email' : 'Confirmar email'} onSubmit={submit}>
      {!token && <Alert severity="error">El enlace está incompleto. Ábralo de nuevo desde el correo.</Alert>}
      {send.isError && (
        <Alert severity="error">
          {send.error instanceof ApiError ? send.error.message : 'No se pudo conectar con el servidor. Intente de nuevo.'}
        </Alert>
      )}
      {send.isSuccess ? (
        <>
          <Alert severity="success">
            {cancel ? 'Cambio cancelado. Su email de ingreso sigue siendo el mismo.' : 'Email confirmado. Desde ahora debe ingresar con el email nuevo.'}
          </Alert>
          {cancel && (
            <>
              <Typography>Si usted no solicitó el cambio, otra persona conoce su contraseña: cámbiela ahora.</Typography>
              <Button component={RouterLink} to="/olvide" variant="contained" size="large" fullWidth>Cambiar contraseña</Button>
            </>
          )}
        </>
      ) : (
        <Button type="submit" variant="contained" size="large" color={cancel ? 'error' : 'primary'} disabled={!token} loading={send.isPending} fullWidth>
          {cancel ? 'Cancelar el cambio' : 'Confirmar email'}
        </Button>
      )}
      <Link component={RouterLink} to="/login" variant="body2" sx={{ textAlign: 'center' }}>Ir a ingresar</Link>
    </AuthCard>
  )
}
