import {
  Avatar, Box, Button, Chip, DialogActions, DialogContent, DialogTitle,
  Divider, Paper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material'
import AlternateEmail from '@mui/icons-material/AlternateEmail'
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import LockOutlined from '@mui/icons-material/LockOutlined'
import SettingsBrightnessOutlined from '@mui/icons-material/SettingsBrightnessOutlined'
import PaletteOutlined from '@mui/icons-material/PaletteOutlined'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { useOutletContext } from 'react-router'
import { api } from '../api'
import FormDialog from '../FormDialog'
import PageHeader from '../PageHeader'
import { getSession, saveSession, type Session } from '../auth'
import GoogleButton from '../GoogleButton'
import GoogleLogo from '../GoogleLogo'
import NewPasswordFields from '../NewPasswordFields'
import { toast } from '../toast'
import { useGoogle } from '../useGoogle'
import { useThemeMode } from '../useThemeMode'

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
  const [open, setOpen] = useState<'email' | 'password' | 'google' | null>(null)
  const queryClient = useQueryClient()
  const usuarios = useQuery({
    queryKey: ['usuarios'],
    queryFn: () => api<{ email: string; pendingEmail?: string }[]>('/api/v1/user'),
  })
  const pendingEmail = usuarios.data?.find(({ email }) => email === getSession()?.email)?.pendingEmail
  const cancelEmail = useMutation({
    mutationFn: () => api<void>('/api/v1/user/me/email', { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      toast('Cambio de email cancelado')
    },
  })
  const clientId = useGoogle()
  const connected = getSession()?.google ?? false
  const { mode, changeMode } = useThemeMode()
  const save = useSaveUser(() => { setSavedName(name); toast('Nombre actualizado') })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate({ name })
  }

  return (
    <Box sx={{ maxWidth: 720, mx: 'auto' }}>
      <PageHeader />
      <Stack spacing={3}>
        <Paper variant="outlined">
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center', p: 3 }}>
            <Avatar aria-hidden sx={{ width: 64, height: 64, bgcolor: 'primary.main', fontSize: 24, fontWeight: 600 }}>
              {iniciales(savedName)}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h5" component="h2" noWrap>{savedName}</Typography>
              <Typography color="textSecondary" noWrap>{getSession()?.email}</Typography>
            </Box>
          </Stack>
          <Divider />
          <Box component="form" onSubmit={submit} sx={{ p: 3 }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
              <TextField label="Nombre" required fullWidth autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" variant="contained" loading={save.isPending} disabled={!name.trim() || name === savedName}>
                Guardar
              </Button>
            </Stack>
          </Box>
        </Paper>

        <Paper variant="outlined">
          <Typography variant="h6" component="h2" sx={{ px: 3, pt: 3, pb: 1 }}>Acceso</Typography>
          <Opcion
            icon={<AlternateEmail />}
            title="Email"
            chip={pendingEmail && <Chip size="small" variant="outlined" color="warning" label="Falta confirmar" />}
            description={pendingEmail
              ? `Mandamos un correo a ${pendingEmail}. Hasta que lo confirmes, seguís entrando con ${getSession()?.email}.`
              : getSession()?.email}
            action={pendingEmail
              ? <Button variant="outlined" color="error" loading={cancelEmail.isPending} onClick={() => cancelEmail.mutate()}>Cancelar cambio</Button>
              : <Button variant="outlined" onClick={() => setOpen('email')}>Cambiar email</Button>}
          />
          <Divider />
          <Opcion
            icon={<LockOutlined />}
            title="Contraseña"
            description="Al cambiarla se cierran tus sesiones en otros dispositivos."
            action={<Button variant="outlined" onClick={() => setOpen('password')}>Cambiar contraseña</Button>}
          />
          {(clientId || connected) && (
            <>
              <Divider />
              <Opcion
                icon={<GoogleLogo />}
                title="Google"
                chip={connected && <Chip size="small" variant="outlined" color="success" label="Conectado" />}
                description={connected ? 'Podés entrar con Google o con tu contraseña.' : 'Conectá tu cuenta para entrar sin escribir la contraseña.'}
                action={
                  <Button variant="outlined" color={connected ? 'error' : 'primary'} onClick={() => setOpen('google')}>
                    {connected ? 'Desconectar Google' : 'Conectar con Google'}
                  </Button>
                }
              />
            </>
          )}
        </Paper>

        <Paper variant="outlined">
          <Typography variant="h6" component="h2" sx={{ px: 3, pt: 3, pb: 1 }}>Apariencia</Typography>
          <Opcion
            icon={<PaletteOutlined />}
            title="Tema"
            action={
              <ToggleButtonGroup
                exclusive
                size="small"
                color="primary"
                aria-label="Tema"
                value={mode}
                onChange={(_, value: 'system' | 'light' | 'dark' | null) => value && changeMode(value)}
              >
                <ToggleButton value="system" sx={{ gap: { xs: 0.5, sm: 1 }, px: { xs: 1, sm: 2 } }}><SettingsBrightnessOutlined fontSize="small" />Sistema</ToggleButton>
                <ToggleButton value="light" sx={{ gap: { xs: 0.5, sm: 1 }, px: { xs: 1, sm: 2 } }}><LightModeOutlined fontSize="small" />Claro</ToggleButton>
                <ToggleButton value="dark" sx={{ gap: { xs: 0.5, sm: 1 }, px: { xs: 1, sm: 2 } }}><DarkModeOutlined fontSize="small" />Oscuro</ToggleButton>
              </ToggleButtonGroup>
            }
          />
        </Paper>
      </Stack>

      <FormDialog open={open === 'email'} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        <EmailForm
          onCancel={() => setOpen(null)}
          onSaved={() => { setOpen(null); toast('Te mandamos un correo para confirmar el email nuevo') }}
        />
      </FormDialog>
      <FormDialog open={open === 'password'} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        <PasswordForm
          onCancel={() => setOpen(null)}
          onSaved={() => { setOpen(null); toast('Contraseña actualizada') }}
        />
      </FormDialog>
      <FormDialog open={open === 'google'} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        <GoogleForm
          clientId={clientId}
          onCancel={() => setOpen(null)}
          onSaved={(message) => { setOpen(null); toast(message) }}
        />
      </FormDialog>
    </Box>
  )
}

const iniciales = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0).toUpperCase()).join('')

function Opcion({ icon, title, chip, description, action }: {
  icon: ReactNode; title: string; chip?: ReactNode; description?: string; action: ReactNode
}) {
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, px: 3, py: 2.5 }}>
      <Stack direction="row" spacing={2} sx={{ flex: 1, alignItems: 'center' }}>
        <Box aria-hidden sx={{ width: 40, height: 40, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: 1, bgcolor: 'action.hover', color: 'primary.main' }}>
          {icon}
        </Box>
        <Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
            {chip}
          </Stack>
          {description && <Typography variant="body2" color="textSecondary">{description}</Typography>}
        </Box>
      </Stack>
      {action}
    </Stack>
  )
}

function EmailForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const save = useSaveUser(onSaved)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({ email: form.get('email'), currentPassword: form.get('currentPassword') })
  }

  return (
    <Box component="form" onSubmit={submit}>
      <DialogTitle>Cambiar email</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField name="email" label="Email nuevo" type="email" required autoFocus autoComplete="email" helperText="Te mandamos un correo ahí para confirmarlo." />
          <TextField name="currentPassword" label="Contraseña actual" type="password" required autoComplete="current-password" />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="contained" loading={save.isPending}>Enviar correo</Button>
      </DialogActions>
    </Box>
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
          <Typography variant="body2" color="textSecondary">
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
