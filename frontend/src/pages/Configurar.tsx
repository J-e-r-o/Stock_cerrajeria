import { Alert, Button, Link, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link as RouterLink, Navigate, useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '../api'
import { logout } from '../auth'
import AuthCard from '../AuthCard'
import CampoTexto from '../CampoTexto'
import NewPasswordFields from '../NewPasswordFields'
import { SETUP_KEY, useSetup } from '../useSetup'

const errorText = (error: Error) =>
  error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor. Intente de nuevo.'

const CODE = 'codigo='

/** First user of the system. Two links lead here: the one in the backend logs (#codigo=...) and the one of the mail (#token). */
export default function Configurar() {
  const hash = useLocation().hash.slice(1)
  return hash && !hash.startsWith(CODE) ? <Confirm token={hash} /> : <Create code={hash.slice(CODE.length)} />
}

function Create({ code }: { code: string }) {
  const required = useSetup()
  const send = useMutation({
    mutationFn: (body: object) => api<void>('/api/v1/auth/setup', { method: 'POST', body: JSON.stringify(body) }),
  })

  if (required === false) return <Navigate to="/login" replace />

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const { name, email, password } = Object.fromEntries(new FormData(event.currentTarget))
    send.mutate({ code, name, email, password })
  }

  return (
    <AuthCard title="Crear el primer usuario" onSubmit={submit}>
      {send.isError && <Alert severity="error">{errorText(send.error)}</Alert>}
      {!code ? (
        <Alert severity="info">Para empezar, abra el enlace que aparece en los logs del backend.</Alert>
      ) : send.isSuccess ? (
        <>
          <Alert severity="success">Se envió un correo. Abra el enlace para confirmar su email y poder ingresar.</Alert>
          <Button onClick={() => send.reset()} fullWidth>Corregir el email o enviar de nuevo</Button>
        </>
      ) : (
        <>
          <CampoTexto
            name="name"
            label="Nombre"
            autoComplete="name"
            required
            autoFocus
            fullWidth
            slotProps={{ htmlInput: { pattern: '.*\\S.*', title: 'No puede tener solo espacios' } }}
          />
          <CampoTexto name="email" type="email" label="Email" autoComplete="username" required fullWidth />
          <NewPasswordFields />
          <Button type="submit" variant="contained" size="large" loading={send.isPending} fullWidth>Enviar correo</Button>
        </>
      )}
    </AuthCard>
  )
}

/** With a button: mail programs open the links by themselves to check them. */
function Confirm({ token }: { token: string }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const confirm = useMutation({
    mutationFn: () => api<void>('/api/v1/auth/confirm-setup', { method: 'POST', body: JSON.stringify({ token }) }),
    onSuccess: () => {
      // A session left from another database would skip the login
      logout()
      // Otherwise the login would send back here
      queryClient.setQueryData(SETUP_KEY, { required: false })
      navigate('/login', { replace: true, state: { accountCreated: true } })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    confirm.mutate()
  }

  return (
    <AuthCard title="Confirmar email" onSubmit={submit}>
      {confirm.isError && <Alert severity="error">{errorText(confirm.error)}</Alert>}
      <Typography>Al confirmarlo se crea su usuario y ya puede ingresar.</Typography>
      <Button type="submit" variant="contained" size="large" loading={confirm.isPending} fullWidth>Confirmar email</Button>
      {confirm.isError && (
        <Link component={RouterLink} to="/configurar" variant="body2" sx={{ textAlign: 'center' }}>Completar los datos de nuevo</Link>
      )}
    </AuthCard>
  )
}
