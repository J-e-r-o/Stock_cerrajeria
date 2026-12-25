import {
  Alert,
  Box,
  Button,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'

type Movimiento = {
  id: number
  fecha: string
  tipo: string
  almacenOrigenId?: number
  almacenDestinoId?: number
  descripcion?: string
  advertencia?: string
}

type Almacen = { id: number; codigo: string; nombre: string }
type Articulo = { id: number; sku: string; nombre: string }

export default function Movimientos() {
  const queryClient = useQueryClient()
  const [result, setResult] = useState<string>()
  const [tipoSeleccionado, setTipoSeleccionado] = useState('entrada')
  const movimientos = useQuery({ queryKey: ['movimientos'], queryFn: () => api<Movimiento[]>('/api/v1/movimientos') })
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })
  const articulos = useQuery({ queryKey: ['articulos'], queryFn: () => api<Articulo[]>('/api/v1/articulos') })

  const create = useMutation({
    mutationFn: (body: object) => api<Movimiento & { advertencia?: string }>('/api/v1/movimientos', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['movimientos'] })
      queryClient.invalidateQueries({ queryKey: ['stock'] })
      setResult(data.advertencia ?? `Movimiento ${data.id} registrado`)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const tipo = String(form.get('tipo'))
    const origen = form.get('origen') ? Number(form.get('origen')) : undefined
    const destino = form.get('destino') ? Number(form.get('destino')) : undefined
    const canal = tipo === 'venta' ? String(form.get('canal') || 'mostrador') : undefined
    const nroOrden = tipo === 'venta' ? String(form.get('nroOrden') || '') || undefined : undefined
    create.mutate({
      tipo,
      almacenOrigenId: origen,
      almacenDestinoId: destino,
      canal,
      nroOrden,
      descripcion: form.get('descripcion') || undefined,
      lineas: [{ articuloId: Number(form.get('articulo')), cantidad: Number(form.get('cantidad')) }],
    })
  }

  return (
    <>
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>Movimientos</Typography>

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Registrar movimiento</Typography>
        <Box component="form" onSubmit={submit}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField name="tipo" label="Tipo" select value={tipoSeleccionado} onChange={(event) => setTipoSeleccionado(event.target.value)} sx={{ minWidth: 160 }}>
              {['entrada', 'venta', 'consumo', 'perdida', 'transferencia', 'ajuste'].map((tipo) =>
                <MenuItem key={tipo} value={tipo}>{tipo}</MenuItem>)}
            </TextField>
            <TextField name="articulo" label="Artículo" select required sx={{ minWidth: 220 }}>
              {articulos.data?.map((articulo) => (
                <MenuItem key={articulo.id} value={articulo.id}>{articulo.sku} - {articulo.nombre}</MenuItem>
              ))}
            </TextField>
            <TextField
              name="cantidad"
              label={tipoSeleccionado === 'ajuste' ? 'Cantidad real contada' : 'Cantidad'}
              type="number"
              required
              defaultValue={1}
              sx={{ width: tipoSeleccionado === 'ajuste' ? 180 : 120 }}
            />
            {tipoSeleccionado === 'venta' && (
              <>
                <TextField name="canal" label="Canal" select defaultValue="mostrador" sx={{ minWidth: 180 }}>
                  <MenuItem value="mostrador">Mostrador</MenuItem>
                  <MenuItem value="mercado_libre">Mercado Libre</MenuItem>
                  <MenuItem value="shopify">Shopify</MenuItem>
                </TextField>
                <TextField name="nroOrden" label="N.º de orden" sx={{ minWidth: 160 }} />
              </>
            )}
            <TextField name="origen" label="Origen" select sx={{ minWidth: 180 }}>
              <MenuItem value="">Ninguno</MenuItem>
              {almacenes.data?.map((almacen) => <MenuItem key={almacen.id} value={almacen.id}>{almacen.nombre}</MenuItem>)}
            </TextField>
            <TextField name="destino" label="Destino" select sx={{ minWidth: 180 }}>
              <MenuItem value="">Ninguno</MenuItem>
              {almacenes.data?.map((almacen) => <MenuItem key={almacen.id} value={almacen.id}>{almacen.nombre}</MenuItem>)}
            </TextField>
            <TextField name="descripcion" label="Descripción" sx={{ minWidth: 220 }} />
            <Button type="submit" variant="contained" sx={{ alignSelf: 'center' }} loading={create.isPending}>Registrar</Button>
          </Stack>
        </Box>
        {create.isError && <Alert severity="error" sx={{ mt: 2 }}>{create.error.message}</Alert>}
        {result && <Alert severity="info" sx={{ mt: 2 }}>{result}</Alert>}
      </Paper>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>ID</TableCell>
              <TableCell>Fecha</TableCell>
              <TableCell>Tipo</TableCell>
              <TableCell>Origen</TableCell>
              <TableCell>Destino</TableCell>
              <TableCell>Descripción</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {movimientos.data?.map((movimiento) => (
              <TableRow key={movimiento.id}>
                <TableCell>{movimiento.id}</TableCell>
                <TableCell>{new Date(movimiento.fecha).toLocaleString()}</TableCell>
                <TableCell>{movimiento.tipo}</TableCell>
                <TableCell>{movimiento.almacenOrigenId ?? '-'}</TableCell>
                <TableCell>{movimiento.almacenDestinoId ?? '-'}</TableCell>
                <TableCell>{movimiento.descripcion ?? '-'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </>
  )
}
