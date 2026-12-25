import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  Paper, Snackbar, Stack, TextField, Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useOutletContext } from 'react-router'
import { api } from '../api'
import { getSession, saveSession, type Session } from '../auth'

function useSaveUser(onSaved: () => void) {
  const queryClient = useQueryClient()
  const setSession = useOutletContext<(session: Session) => void>()
  return useMutation({
    mutationFn: (body: object) => api<Session>('/api/v1/user/me', { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: ({ token, name, email }) => {
      // The previous token stops working when the password changes
      const session = { token, name, email }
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
  const [open, setOpen] = useState(false)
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
            <TextField label="Nombre" required fullWidth autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" variant="contained" loading={save.isPending} disabled={!name.trim() || name === savedName}>
              Guardar
            </Button>
          </Stack>
          <Button onClick={() => setOpen(true)}>Cambiar contraseña</Button>
        </Stack>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <PasswordForm
          onCancel={() => setOpen(false)}
          onSaved={() => { setOpen(false); setMessage('Contraseña actualizada') }}
        />
      </Dialog>
      <Snackbar open={message !== ''} autoHideDuration={4000} onClose={() => setMessage('')} message={message} />
    </>
  )
}

function PasswordForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const mismatch = repeat !== '' && password !== repeat
  const save = useSaveUser(onSaved)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const currentPassword = new FormData(event.currentTarget).get('currentPassword')
    if (password === repeat) save.mutate({ currentPassword, password })
  }

  return (
    <Box component="form" onSubmit={submit}>
      <DialogTitle>Cambiar contraseña</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {save.isError && <Alert severity="error">{save.error.message}</Alert>}
          <TextField name="currentPassword" label="Contraseña actual" type="password" required autoFocus autoComplete="current-password" />
          <TextField
            label="Contraseña nueva"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            // The API ignores blank passwords, so spaces alone would look saved without being changed
            slotProps={{ htmlInput: { pattern: '.*\\S.*', title: 'No puede tener solo espacios' } }}
          />
          <TextField
            label="Repetir contraseña nueva"
            type="password"
            required
            autoComplete="new-password"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            error={mismatch}
            helperText={mismatch && 'Las contraseñas no coinciden'}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="contained" loading={save.isPending} disabled={mismatch}>Guardar</Button>
      </DialogActions>
    </Box>
  )
}
