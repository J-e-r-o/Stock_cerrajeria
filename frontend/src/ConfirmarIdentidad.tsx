import { Button, Typography } from '@mui/material'
import { useState } from 'react'
import CampoTexto from './CampoTexto'
import GoogleButton from './GoogleButton'
import PasswordToggle from './PasswordToggle'
import { useGoogle } from './useGoogle'

export function ConfirmarConGoogle({ loading, onCredential }: { loading: boolean; onCredential: (credential: string) => void }) {
  const clientId = useGoogle()
  return (
    <>
      <Typography variant="body2" color="textSecondary">
        {clientId ? 'Para guardar, confirme con la cuenta de Google que tiene conectada.' : 'No se pudo conectar con Google. Intente de nuevo más tarde.'}
      </Typography>
      {loading ? <Button loading fullWidth>Guardando</Button> : clientId && <GoogleButton clientId={clientId} onCredential={onCredential} />}
    </>
  )
}

export function ContrasenaActual({ autoFocus, helperText }: { autoFocus?: boolean; helperText?: string }) {
  const [show, setShow] = useState(false)
  return (
    <CampoTexto
      name="currentPassword"
      label="Contraseña actual"
      type={show ? 'text' : 'password'}
      required
      autoFocus={autoFocus}
      helperText={helperText}
      autoComplete="current-password"
      slotProps={{ input: { endAdornment: <PasswordToggle show={show} onToggle={() => setShow((v) => !v)} /> } }}
    />
  )
}
