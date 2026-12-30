import {
  Avatar, Box, Button, Chip, DialogActions, DialogContent, DialogTitle,
  Divider, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material'
import AlternateEmail from '@mui/icons-material/AlternateEmail'
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import LockOutlined from '@mui/icons-material/LockOutlined'
import SettingsBrightnessOutlined from '@mui/icons-material/SettingsBrightnessOutlined'
import PaletteOutlined from '@mui/icons-material/PaletteOutlined'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useOutletContext } from 'react-router'
import { version } from '../../package.json'
import { api } from '../api'
import CampoTexto from '../CampoTexto'
import FormDialog from '../FormDialog'
import PageHeader from '../PageHeader'
import { getSession, saveSession, type Session } from '../auth'
import GoogleButton from '../GoogleButton'
import GoogleLogo from '../GoogleLogo'
import NewPasswordFields from '../NewPasswordFields'
import PasswordToggle from '../PasswordToggle'
import { toast } from '../toast'
import { useGoogle } from '../useGoogle'
import { useThemeMode } from '../useThemeMode'

function useSaveUser(onSaved: () => void, path = '/api/v1/user/me') {
  const queryClient = useQueryClient()
  const setSession = useOutletContext<(session: Session) => void>()
  return useMutation({
    mutationFn: (body: object) => api<Session>(path, { method: 'PUT', body: JSON.stringify(body) }),
    onSuccess: (session) => {
      // The previous token stops working when the password or the Google account change
      setSession(saveSession(session))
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
  const sinClave = getSession()?.hasPassword === false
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
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
              <CampoTexto label="Nombre" required fullWidth autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" variant="contained" loading={save.isPending} disabled={!name.trim() || name === savedName} sx={{ minHeight: { sm: 56 } }}>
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
            chip={pendingEmail && <Chip size="small" variant="outlined" color="warning" label="Pendiente de confirmación" />}
            description={pendingEmail
              ? `Se envió un correo a ${pendingEmail}. Hasta que lo confirme, debe ingresar con ${getSession()?.email}.`
              : getSession()?.email}
            action={pendingEmail
              ? <Button variant="outlined" color="error" loading={cancelEmail.isPending} onClick={() => cancelEmail.mutate()}>Cancelar cambio</Button>
              : <Button variant="outlined" onClick={() => setOpen('email')}>Cambiar email</Button>}
          />
          <Divider />
          <Opcion
            icon={<LockOutlined />}
            title="Contraseña"
            description={sinClave ? 'Puede crear una para ingresar sin Google.' : 'Al cambiarla se cierran sus sesiones en otros dispositivos.'}
            action={<Button variant="outlined" onClick={() => setOpen('password')}>{sinClave ? 'Crear contraseña' : 'Cambiar contraseña'}</Button>}
          />
          {(clientId || connected) && (
            <>
              <Divider />
              <Opcion
                icon={<GoogleLogo />}
                title="Google"
                chip={connected && <Chip size="small" variant="outlined" color="success" label="Conectado" />}
                description={sinClave ? 'Ingresa con Google. Para desconectarlo, primero cree una contraseña.' : connected ? 'Puede ingresar con Google o con su contraseña.' : 'Conecte su cuenta para ingresar sin escribir la contraseña.'}
                action={
                  <Button variant="outlined" color={connected ? 'error' : 'primary'} disabled={sinClave} onClick={() => setOpen('google')}>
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
        <Typography variant="body2" color="textSecondary" align="center">Versión {version}</Typography>
      </Stack>

      <FormDialog open={open === 'email'} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        <EmailForm
          onCancel={() => setOpen(null)}
          onSaved={() => { setOpen(null); toast('Se envió un correo para confirmar el email nuevo') }}
        />
      </FormDialog>
      <FormDialog open={open === 'password'} onClose={() => setOpen(null)} fullWidth maxWidth="xs">
        <PasswordForm
          onCancel={() => setOpen(null)}
          onSaved={() => { setOpen(null); toast('Contraseña guardada') }}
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

/** A user without a password confirms with Google, whose button also sends the form. */
function useConfirmarConGoogle() {
  // Fixed while the dialog closes, when the session already changed
  const [conGoogle] = useState(() => getSession()?.hasPassword === false)
  const formRef = useRef<HTMLFormElement>(null)
  const credential = useRef('')
  const enviar = useCallback((value: string) => {
    credential.current = value
    // Validates like the button of a form
    formRef.current?.requestSubmit()
  }, [])
  return { conGoogle, formRef, credential, enviar }
}

function ConfirmarConGoogle({ loading, onCredential }: { loading: boolean; onCredential: (credential: string) => void }) {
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

function EmailForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const save = useSaveUser(onSaved)
  const { conGoogle, formRef, credential, enviar } = useConfirmarConGoogle()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Enter in a field, before choosing the account
    if (conGoogle && !credential.current) return
    const form = new FormData(event.currentTarget)
    save.mutate({ email: form.get('email'), ...(conGoogle ? { googleCredential: credential.current } : { currentPassword: form.get('currentPassword') }) })
  }

  return (
    <Box component="form" ref={formRef} onSubmit={submit}>
      <DialogTitle>Cambiar email</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <CampoTexto name="email" label="Email nuevo" type="email" required autoFocus autoComplete="email" helperText="Se enviará un correo a esa dirección para confirmarlo." />
          {conGoogle
            ? <ConfirmarConGoogle loading={save.isPending} onCredential={enviar} />
            : <ContrasenaActual />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        {!conGoogle && <Button type="submit" variant="contained" loading={save.isPending}>Enviar correo</Button>}
      </DialogActions>
    </Box>
  )
}

function ContrasenaActual({ autoFocus }: { autoFocus?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <CampoTexto
      name="currentPassword"
      label="Contraseña actual"
      type={show ? 'text' : 'password'}
      required
      autoFocus={autoFocus}
      autoComplete="current-password"
      slotProps={{ input: { endAdornment: <PasswordToggle show={show} onToggle={() => setShow((v) => !v)} /> } }}
    />
  )
}

function PasswordForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const save = useSaveUser(onSaved)
  const { conGoogle, formRef, credential, enviar } = useConfirmarConGoogle()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (conGoogle && !credential.current) return
    const form = new FormData(event.currentTarget)
    save.mutate({ password: form.get('password'), ...(conGoogle ? { googleCredential: credential.current } : { currentPassword: form.get('currentPassword') }) })
  }

  return (
    <Box component="form" ref={formRef} onSubmit={submit}>
      <DialogTitle>{conGoogle ? 'Crear contraseña' : 'Cambiar contraseña'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {!conGoogle && <ContrasenaActual autoFocus />}
          <NewPasswordFields />
          {conGoogle && <ConfirmarConGoogle loading={save.isPending} onCredential={enviar} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        {!conGoogle && <Button type="submit" variant="contained" loading={save.isPending}>Guardar</Button>}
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
            {connected ? 'Podrá ingresar únicamente con su contraseña.'
              : choosing ? 'Elija la cuenta con la que desea ingresar. Su contraseña seguirá funcionando.'
              : 'Cuenta elegida. Confirme con su contraseña de este sistema, no la de Google.'}
          </Typography>
          {choosing
            ? <GoogleButton clientId={clientId} onCredential={setCredential} />
            : <ContrasenaActual autoFocus />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        {!choosing && <Button type="submit" variant="contained" loading={save.isPending}>{connected ? 'Desconectar' : 'Conectar'}</Button>}
      </DialogActions>
    </Box>
  )
}
