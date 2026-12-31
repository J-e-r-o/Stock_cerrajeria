import {
  Alert, Box, Button, Chip, DialogActions, DialogContent,
  DialogTitle, MenuItem, Paper, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import LinkOff from '@mui/icons-material/LinkOff'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'
import CampoTexto from '../CampoTexto'
import { ConfirmarConGoogle, ContrasenaActual } from '../ConfirmarIdentidad'
import FormDialog from '../FormDialog'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import RowActions from '../RowActions'
import TableSkeleton from '../TableSkeleton'
import { usePorPartes } from '../usePorPartes'
import { getSession } from '../auth'
import { toast } from '../toast'
import ConfirmDialog from '../ConfirmDialog'
import GoogleLogo from '../GoogleLogo'
import { useConfirmarConGoogle } from '../useConfirmarConGoogle'

type Usuario = { publicId: string; name: string; email: string; google: boolean; admin: boolean }

export default function Personal() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Usuario | null>(null)
  const [deleting, setDeleting] = useState<Usuario | null>(null)
  const [disconnecting, setDisconnecting] = useState<Usuario | null>(null)
  const usuarios = useQuery({ queryKey: ['usuarios'], queryFn: () => api<Usuario[]>('/api/v1/user') })
  // From the list and not from the session, that keeps what it was when it started. The API checks it again
  const esAdmin = !!usuarios.data?.some(({ email, admin }) => admin && email === getSession()?.email)
  const { visibles, mas } = usePorPartes(usuarios.data)
  const remove = useMutation({
    mutationFn: (usuario: Usuario) => api<void>(`/api/v1/user/${usuario.publicId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      setDeleting(null)
      toast('Personal eliminado')
    },
  })

  const disconnect = useMutation({
    mutationFn: (usuario: Usuario) => api<void>(`/api/v1/user/${usuario.publicId}/google`, { method: 'DELETE' }),
    onSuccess: (_, usuario) => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      setDisconnecting(null)
      toast(`Google desconectado de ${usuario.name}`)
    },
  })

  function openForm(usuario: Usuario | null) {
    setEditing(usuario)
    setOpen(true)
  }

  return (
    <>
      <PageHeader action={esAdmin && <Button variant="contained" onClick={() => openForm(null)}>Nuevo personal</Button>} />
      <LoadError queries={[usuarios]}>No se pudo cargar el personal.</LoadError>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead><TableRow>
              <TableCell>Nombre</TableCell><TableCell>Email</TableCell><TableCell>Tipo</TableCell>
              <TableCell align="right">{esAdmin && 'Acciones'}</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {usuarios.isLoading ? <TableSkeleton columns={4} height={44} /> : visibles?.map((usuario) => (
                <TableRow key={usuario.publicId}>
                  <TableCell data-label="Nombre">
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <span>{usuario.name}</span>
                      {usuario.google && <GoogleLogo />}
                    </Stack>
                  </TableCell>
                  <TableCell data-label="Email">{usuario.email}</TableCell>
                  <TableCell data-label="Tipo">
                    <Chip size="small" color={usuario.admin ? 'error' : 'success'} label={usuario.admin ? 'Administrador' : 'Personal'} />
                  </TableCell>
                  <TableCell data-label="" align="right">
                    {/* Your own user is changed in Ajustes */}
                    {usuario.email === getSession()?.email ? '-' : esAdmin && (
                      <RowActions item="personal" name={usuario.name} onEdit={() => openForm(usuario)} onDelete={() => setDeleting(usuario)}>
                        {usuario.google && (
                          <Button startIcon={<LinkOff />} aria-label={`Desconectar Google de ${usuario.name}`} onClick={() => setDisconnecting(usuario)}>
                            Desconectar Google
                          </Button>
                        )}
                      </RowActions>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
      </Paper>
      {mas}

      <FormDialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <PersonalForm editing={editing} onClose={() => setOpen(false)} />
      </FormDialog>
      <ConfirmDialog
        open={!!deleting}
        title="Eliminar personal"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
      >
        ¿Eliminar a {deleting?.name}? Ya no podrá ingresar al sistema.
      </ConfirmDialog>
      <ConfirmDialog
        open={!!disconnecting}
        title="Desconectar Google"
        action="Desconectar"
        loading={disconnect.isPending}
        onClose={() => setDisconnecting(null)}
        onConfirm={() => disconnecting && disconnect.mutate(disconnecting)}
      >
        ¿Desconectar el Google de {disconnecting?.name}? Se cerrarán sus sesiones y deberá ingresar con su contraseña. Si no tiene, puede crearla desde «¿Olvidó su contraseña?».
      </ConfirmDialog>
    </>
  )
}

function PersonalForm({ editing, onClose }: { editing: Usuario | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [tipo, setTipo] = useState(editing?.admin ? 'administrador' : 'personal')
  const [email, setEmail] = useState(editing?.email ?? '')
  const { conGoogle, formRef, credential, enviar } = useConfirmarConGoogle()
  const admin = tipo === 'administrador'
  // The API asks for it too. Only the name changes without it
  const confirmar = !editing || email !== editing.email || admin !== editing.admin
  const save = useMutation({
    mutationFn: (body: object) => api<Usuario>(editing ? `/api/v1/user/${editing.publicId}` : '/api/v1/user/create', {
      method: editing ? 'PUT' : 'POST', body: JSON.stringify(body),
    }),
    onSuccess: ({ email }) => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      onClose()
      toast(editing ? 'Cambios guardados' : `Invitación enviada a ${email}`)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // Enter in a field, before choosing the account
    if (confirmar && conGoogle && !credential.current) return
    const form = new FormData(event.currentTarget)
    save.mutate({
      name: form.get('name'), email, admin,
      ...(confirmar && (conGoogle ? { googleCredential: credential.current } : { currentPassword: form.get('currentPassword') })),
    })
  }

  return (
    <Box component="form" ref={formRef} onSubmit={submit}>
      <DialogTitle>{editing ? 'Editar personal' : 'Nuevo personal'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <CampoTexto name="name" label="Nombre" required autoComplete="off" defaultValue={editing?.name ?? ''} />
          <CampoTexto name="email" label="Email" type="email" required autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} />
          <TextField name="tipo" label="Tipo" select required value={tipo} onChange={(event) => setTipo(event.target.value)}>
            <MenuItem value="personal">Personal</MenuItem><MenuItem value="administrador">Administrador</MenuItem>
          </TextField>
          {admin && <Alert severity="warning">Los administradores pueden agregar, editar y eliminar personal.</Alert>}
          {!editing && <Typography variant="body2" color="textSecondary">El personal recibirá un correo para activar su cuenta.</Typography>}
          {confirmar && (conGoogle
            ? <ConfirmarConGoogle loading={save.isPending} onCredential={enviar} />
            : <ContrasenaActual helperText="La de su propio usuario, para confirmar el cambio." />)}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        {!(confirmar && conGoogle) && <Button type="submit" variant="contained" loading={save.isPending}>{editing ? 'Guardar' : 'Crear'}</Button>}
      </DialogActions>
    </Box>
  )
}
