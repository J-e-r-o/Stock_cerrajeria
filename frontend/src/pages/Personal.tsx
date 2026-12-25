import {
  Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, IconButton, Paper, Snackbar, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { getSession } from '../auth'

type Usuario = { publicId: string; name: string; email: string; admin: boolean }

export default function Personal() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Usuario | null>(null)
  const [message, setMessage] = useState('')
  const usuarios = useQuery({ queryKey: ['usuarios'], queryFn: () => api<Usuario[]>('/api/v1/user') })
  const save = useMutation({
    mutationFn: (body: object) => api<Usuario>(editing ? `/api/v1/user/${editing.publicId}` : '/api/v1/user/create', {
      method: editing ? 'PUT' : 'POST', body: JSON.stringify(body),
    }),
    onSuccess: ({ email }) => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      setOpen(false)
      setMessage(editing ? 'Cambios guardados' : `Invitación enviada a ${email}`)
    },
  })
  const remove = useMutation({
    mutationFn: (usuario: Usuario) => api<void>(`/api/v1/user/${usuario.publicId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['usuarios'] }),
  })

  function openForm(usuario: Usuario | null) {
    setEditing(usuario)
    save.reset()
    setOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({ name: form.get('name'), email: form.get('email'), admin: form.has('admin') })
  }

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">Personal</Typography>
        <Button variant="contained" onClick={() => openForm(null)}>Nuevo usuario</Button>
      </Stack>
      {usuarios.isError && <Alert severity="error" sx={{ mb: 2 }}>No se pudo cargar el personal.</Alert>}
      {remove.isError && <Alert severity="error" sx={{ mb: 2 }}>{remove.error.message}</Alert>}

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        {usuarios.isLoading ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box> : (
          <Table>
            <TableHead><TableRow>
              <TableCell>Nombre</TableCell><TableCell>Email</TableCell><TableCell>Rol</TableCell>
              <TableCell align="right">Acciones</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {usuarios.data?.map((usuario) => (
                <TableRow key={usuario.publicId}>
                  <TableCell>{usuario.name}</TableCell><TableCell>{usuario.email}</TableCell>
                  <TableCell>{usuario.admin ? 'Administrador' : 'Empleado'}</TableCell>
                  <TableCell align="right">
                    {/* Your own user is changed in Ajustes */}
                    {usuario.email === getSession()?.email ? 'Tu usuario' : (
                      <>
                        <IconButton aria-label={`Editar ${usuario.name}`} onClick={() => openForm(usuario)}><EditOutlined /></IconButton>
                        <IconButton aria-label={`Eliminar ${usuario.name}`} onClick={() => {
                          if (window.confirm(`¿Eliminar a ${usuario.name}? No va a poder ingresar más.`)) remove.mutate(usuario)
                        }}><DeleteOutlined /></IconButton>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{editing ? 'Editar usuario' : 'Nuevo usuario'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {save.isError && <Alert severity="error">{save.error.message}</Alert>}
              <TextField name="name" label="Nombre" required autoComplete="off" defaultValue={editing?.name ?? ''} />
              <TextField name="email" label="Email" type="email" required autoComplete="off" defaultValue={editing?.email ?? ''} />
              <FormControlLabel control={<Checkbox name="admin" defaultChecked={editing?.admin} />} label="Administrador: puede gestionar el personal" />
              {!editing && <Typography variant="body2" color="text.secondary">Le va a llegar un correo para elegir su contraseña.</Typography>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" loading={save.isPending}>{editing ? 'Guardar' : 'Crear'}</Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Snackbar open={message !== ''} autoHideDuration={4000} onClose={() => setMessage('')} message={message} />
    </>
  )
}
