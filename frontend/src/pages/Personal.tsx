import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'

type Usuario = { publicId: string; name: string; email: string }

export default function Personal() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const usuarios = useQuery({ queryKey: ['usuarios'], queryFn: () => api<Usuario[]>('/api/v1/user') })
  const create = useMutation({
    mutationFn: (body: object) => api<Usuario>('/api/v1/user/create', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] })
      setOpen(false)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    create.mutate(Object.fromEntries(new FormData(event.currentTarget)))
  }

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">Personal</Typography>
        <Button variant="contained" onClick={() => { create.reset(); setOpen(true) }}>Nuevo usuario</Button>
      </Stack>
      {usuarios.isError && <Alert severity="error" sx={{ mb: 2 }}>No se pudo cargar el personal.</Alert>}

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        {usuarios.isLoading ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box> : (
          <Table>
            <TableHead><TableRow><TableCell>Nombre</TableCell><TableCell>Email</TableCell></TableRow></TableHead>
            <TableBody>
              {usuarios.data?.map((usuario) => (
                <TableRow key={usuario.publicId}>
                  <TableCell>{usuario.name}</TableCell><TableCell>{usuario.email}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={submit}>
          <DialogTitle>Nuevo usuario</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {create.isError && <Alert severity="error">{create.error.message}</Alert>}
              <TextField name="name" label="Nombre" required autoComplete="off" />
              <TextField name="email" label="Email" type="email" required autoComplete="off" />
              <TextField name="password" label="Contraseña" type="password" required autoComplete="new-password" />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" loading={create.isPending}>Crear</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  )
}
