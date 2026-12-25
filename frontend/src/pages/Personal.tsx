import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, Paper, Snackbar, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import LinkOff from '@mui/icons-material/LinkOff'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'
import { getSession } from '../auth'
import GoogleLogo from '../GoogleLogo'

type Usuario = { publicId: string; name: string; email: string; google: boolean }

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

  const disconnect = useMutation({
    mutationFn: (usuario: Usuario) => api<void>(`/api/v1/user/${usuario.publicId}/google`, { method: 'DELETE' }),
    onSuccess: (_, usuario) => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      setMessage(`Google desconectado de ${usuario.name}`)
    },
  })

  function openForm(usuario: Usuario | null) {
    setEditing(usuario)
    save.reset()
    setOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({ name: form.get('name'), email: form.get('email') })
  }

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">Personal</Typography>
        <Button variant="contained" onClick={() => openForm(null)}>Nuevo usuario</Button>
      </Stack>
      {usuarios.isError && <Alert severity="error" sx={{ mb: 2 }}>No se pudo cargar el personal.</Alert>}
      {remove.isError && <Alert severity="error" sx={{ mb: 2 }}>{remove.error.message}</Alert>}
      {disconnect.isError && <Alert severity="error" sx={{ mb: 2 }}>{disconnect.error.message}</Alert>}

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        {usuarios.isLoading ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box> : (
          <Table>
            <TableHead><TableRow>
              <TableCell>Nombre</TableCell><TableCell>Email</TableCell>
              <TableCell align="right">Acciones</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {usuarios.data?.map((usuario) => (
                <TableRow key={usuario.publicId}>
                  <TableCell>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <span>{usuario.name}</span>
                      {usuario.google && <GoogleLogo />}
                    </Stack>
                  </TableCell>
                  <TableCell>{usuario.email}</TableCell>
                  <TableCell align="right">
                    {/* Your own user is changed in Ajustes */}
                    {usuario.email === getSession()?.email ? 'Tu usuario' : (
                      <>
                        {usuario.google && (
                          <IconButton title="Desconectar Google" aria-label={`Desconectar Google de ${usuario.name}`} onClick={() => {
                            if (window.confirm(`¿Desconectar el Google de ${usuario.name}? Se cierran sus sesiones y va a entrar con su contraseña.`)) disconnect.mutate(usuario)
                          }}><LinkOff /></IconButton>
                        )}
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
