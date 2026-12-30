import { Alert, Button, Link } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link as RouterLink } from 'react-router'
import { api } from '../api'
import AuthCard from '../AuthCard'
import CampoTexto from '../CampoTexto'

export default function Olvide() {
  const send = useMutation({
    mutationFn: (body: object) => api<void>('/api/v1/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    send.mutate(Object.fromEntries(new FormData(event.currentTarget)))
  }

  return (
    <AuthCard title="Recuperar contraseña" onSubmit={submit}>
      {send.isError && <Alert severity="error">No se pudo enviar la solicitud. Intente de nuevo.</Alert>}
      {send.isSuccess ? (
        <Alert severity="success">Si el email corresponde a un usuario, recibirá un correo para cambiar la contraseña.</Alert>
      ) : (
        <>
          <CampoTexto name="email" type="email" label="Email" autoComplete="username" required autoFocus fullWidth />
          <Button type="submit" variant="contained" size="large" loading={send.isPending} fullWidth>Enviar correo</Button>
        </>
      )}
      <Link component={RouterLink} to="/login" variant="body2" sx={{ textAlign: 'center' }}>Volver a ingresar</Link>
    </AuthCard>
  )
}
