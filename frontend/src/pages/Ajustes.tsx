import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  InputAdornment, Paper, Snackbar, Stack, TextField, Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router'
import { api } from '../api'
import { getSession, saveSession, type Session } from '../auth'
import GoogleButton from '../GoogleButton'
import GoogleLogo from '../GoogleLogo'
import NewPasswordFields from '../NewPasswordFields'
import { useGoogle } from '../useGoogle'

function useSaveUser(onSaved: () => void, path = '/api/v1/user/me') {
  const queryClient = useQueryClient()
  const setSession = useOutletContext<(session: Session) => void>()
  return useMutation({
    mutationFn: (body: object) => api<Session>(path, { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: ({ token, name, email, google }) => {
      // The previous token stops working when the password or the Google account change
      const session = { token, name, email, google }
      saveSession(session)
      setSession(session)
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      onSaved()
    },
  })
}

export default function Ajustes() {
  const [savedName, setSavedName] = useState(() => getSession()?.name ?? '')
  const [name, setName] = useState(savedName)
  const [open, setOpen] = useState<'password' | 'google' | null>(null)
  const clientId = useGoogle()
  const connected = getSession()?.google ?? false
  const [message, setMessage] = useState('')
  const save = useSaveUser(() => { setSavedName(name); setMessage('Nombre actualizado') })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate({ name })
  }

  return (
    <>
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>Ajustes</Typography>
      <Paper variant="outlined" sx={{ p: 3, maxWidth: 480 }}>
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          {save.isError && <Alert severity="error">{save.error.message}</Alert>}
          <Stack component="form" direction="row" spacing={2} onSubmit={submit} sx={{ width: '100%' }}>
            <TextField
              label="Nombre" required fullWidth autoComplete="name" value={name} onChange={(e) => setName(e.target.value)}
              slotProps={{ input: { endAdornment: connected && <InputAdornment position="end"><GoogleLogo /></InputAdornment> } }}
            />
            <Button type="submit" variant="contained" loading={save.isPending} disabled={!name.trim() || name === savedName}>
              Guardar
            </Button>
          </Stack>
          <Button onClick={() => setOpen('password')}>Cambiar contraseña</Button>
          {(clientId || connected) && (
            <Button onClick={() => setOpen('google')}>{connected ? 'Desconectar Google' : 'Conectar con Google'}</Button>
          )}
        </Stack>
      </Paper>

      <Dialog open={open === 'password'} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        <PasswordForm
          onCancel={() => setOpen(null)}
          onSaved={() => { setOpen(null); setMessage('Contraseña actualizada') }}
        />
      </Dialog>
      <Dialog open={open === 'google'} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        <GoogleForm
          clientId={clientId}
          onCancel={() => setOpen(null)}
          onSaved={(message) => { setOpen(null); setMessage(message) }}
        />
      </Dialog>
      <Snackbar open={message !== ''} autoHideDuration={4000} onClose={() => setMessage('')} message={message} />
    </>
  )
}

function PasswordForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const save = useSaveUser(onSaved)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({ currentPassword: form.get('currentPassword'), password: form.get('password') })
  }

  return (
    <Box component="form" onSubmit={submit}>
      <DialogTitle>Cambiar contraseña</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {save.isError && <Alert severity="error">{save.error.message}</Alert>}
          <TextField name="currentPassword" label="Contraseña actual" type="password" required autoFocus autoComplete="current-password" />
          <NewPasswordFields />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="contained" loading={save.isPending}>Guardar</Button>
      </DialogActions>
    </Box>
  )
}

function GoogleForm({ clientId, onCancel, onSaved }: {
  clientId: string; onCancel: () => void; onSaved: (message: string) => void
}) {
  // Fixed while the dialog closes, when the session already changed
  const [connected] = useState(() => getSession()?.google ?? false)
  const [credential, setCredential] = useState<string | null>(null)
  const save = useSaveUser(() => onSaved(connected ? 'Google desconectado' : 'Google conectado'), '/api/v1/user/me/google')
  const choosing = !connected && !credential

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate({ credential, currentPassword: new FormData(event.currentTarget).get('currentPassword') })
  }

  return (
    <Box component="form" onSubmit={submit}>
      <DialogTitle>{connected ? 'Desconectar Google' : 'Conectar con Google'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {save.isError && <Alert severity="error">{save.error.message}</Alert>}
          <Typography variant="body2" color="text.secondary">
            {connected ? 'Vas a entrar solo con tu contraseña.'
              : choosing ? 'Elegí la cuenta con la que querés entrar. Tu contraseña va a seguir funcionando.'
              : 'Cuenta elegida. Confirmá con tu contraseña de este sistema, no la de Google.'}
          </Typography>
          {choosing
            ? <GoogleButton clientId={clientId} onCredential={setCredential} />
            : <TextField name="currentPassword" label="Contraseña actual" type="password" required autoFocus autoComplete="current-password" />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        {!choosing && <Button type="submit" variant="contained" loading={save.isPending}>{connected ? 'Desconectar' : 'Conectar'}</Button>}
      </DialogActions>
    </Box>
  )
}
