import {
  Box, Button, DialogActions, DialogContent,
  DialogTitle, Paper, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import LinkOff from '@mui/icons-material/LinkOff'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'
import FormDialog from '../FormDialog'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import RowActions from '../RowActions'
import TableSkeleton from '../TableSkeleton'
import { getSession } from '../auth'
import { toast } from '../toast'
import ConfirmDialog from '../ConfirmDialog'
import GoogleLogo from '../GoogleLogo'

type Usuario = { publicId: string; name: string; email: string; google: boolean }

export default function Personal() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Usuario | null>(null)
  const [deleting, setDeleting] = useState<Usuario | null>(null)
  const [disconnecting, setDisconnecting] = useState<Usuario | null>(null)
  const usuarios = useQuery({ queryKey: ['usuarios'], queryFn: () => api<Usuario[]>('/api/v1/user') })
  const save = useMutation({
    mutationFn: (body: object) => api<Usuario>(editing ? `/api/v1/user/${editing.publicId}` : '/api/v1/user/create', {
      method: editing ? 'PUT' : 'POST', body: JSON.stringify(body),
    }),
    onSuccess: ({ email }) => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      setOpen(false)
      toast(editing ? 'Cambios guardados' : `Invitación enviada a ${email}`)
    },
  })
  const remove = useMutation({
    mutationFn: (usuario: Usuario) => api<void>(`/api/v1/user/${usuario.publicId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      setDeleting(null)
      toast('Usuario eliminado')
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({ name: form.get('name'), email: form.get('email') })
  }

  return (
    <>
      <PageHeader action={<Button variant="contained" onClick={() => openForm(null)}>Nuevo usuario</Button>} />
      <LoadError queries={[usuarios]}>No se pudo cargar el personal.</LoadError>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead><TableRow>
              <TableCell>Nombre</TableCell><TableCell>Email</TableCell>
              <TableCell align="right">Acciones</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {usuarios.isLoading ? <TableSkeleton columns={3} height={44} /> : usuarios.data?.map((usuario) => (
                <TableRow key={usuario.publicId}>
                  <TableCell data-label="Nombre">
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <span>{usuario.name}</span>
                      {usuario.google && <GoogleLogo />}
                    </Stack>
                  </TableCell>
                  <TableCell data-label="Email">{usuario.email}</TableCell>
                  <TableCell data-label="" align="right">
                    {/* Your own user is changed in Ajustes */}
                    {usuario.email === getSession()?.email ? 'Usuario actual' : (
                      <RowActions item="usuario" name={usuario.name} onEdit={() => openForm(usuario)} onDelete={() => setDeleting(usuario)}>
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

      <FormDialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{editing ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField name="name" label="Nombre" required autoComplete="off" defaultValue={editing?.name ?? ''} />
              <TextField name="email" label="Email" type="email" required autoComplete="off" defaultValue={editing?.email ?? ''} />
              {!editing && <Typography variant="body2" color="textSecondary">El usuario recibirá un correo para activar su cuenta.</Typography>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" loading={save.isPending}>{editing ? 'Guardar' : 'Crear'}</Button>
          </DialogActions>
        </Box>
      </FormDialog>
      <ConfirmDialog
        open={!!deleting}
        title="Eliminar usuario"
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
