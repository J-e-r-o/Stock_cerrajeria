import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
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
import { useState } from 'react'
import { api } from '../api'

type Almacen = { id: number; nombre: string }
type InventarioFisico = {
  periodo: string
  articuloId: number
  sku: string
  articulo: string
  almacenId: number
  almacen: string
  cantidad: number
  valor: number
}

const currentMonth = new Date().toISOString().slice(0, 7)

export default function InventarioFisico() {
  const queryClient = useQueryClient()
  const [periodo, setPeriodo] = useState(currentMonth)
  const [almacenId, setAlmacenId] = useState('')
  const [confirmarCierre, setConfirmarCierre] = useState(false)
  const [sobrescribir, setSobrescribir] = useState(false)

  const almacenes = useQuery({
    queryKey: ['almacenes'],
    queryFn: () => api<Almacen[]>('/api/v1/almacenes'),
  })
  const inventario = useQuery({
    queryKey: ['stock-mensual', periodo, almacenId],
    queryFn: () => api<InventarioFisico[]>(
      `/api/v1/stock-mensual?periodo=${periodo}-01${almacenId ? `&almacenId=${almacenId}` : ''}`,
    ),
  })
  const cerrar = useMutation({
    mutationFn: (sobrescribirCierre: boolean) => api<InventarioFisico[]>(
      `/api/v1/stock-mensual/cierre?periodo=${periodo}-01&sobrescribir=${sobrescribirCierre}`,
      { method: 'POST' },
    ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock-mensual'] })
      setConfirmarCierre(false)
      setSobrescribir(false)
    },
  })

  function descargarCsv() {
    const rows = [
      ['Periodo', 'SKU', 'Articulo', 'Almacen', 'Cantidad', 'Valor'],
      ...(inventario.data ?? []).map((item) => [
        item.periodo, item.sku, item.articulo, item.almacen, item.cantidad, item.valor,
      ]),
    ]
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `inventario-fisico-${periodo}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>Inventario físico</Typography>
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: 'center' }}>
          <TextField
            label="Mes"
            type="month"
            value={periodo}
            onChange={(event) => setPeriodo(event.target.value)}
            sx={{ minWidth: 180 }}
          />
          <TextField
            label="Almacén"
            select
            value={almacenId}
            onChange={(event) => setAlmacenId(event.target.value)}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">Todos</MenuItem>
            {almacenes.data?.map((almacen) => (
              <MenuItem key={almacen.id} value={almacen.id}>{almacen.nombre}</MenuItem>
            ))}
          </TextField>
          <Button variant="contained" onClick={() => setConfirmarCierre(true)}>
            Generar cierre
          </Button>
          <Button variant="outlined" onClick={descargarCsv} disabled={!inventario.data?.length}>
            Descargar CSV
          </Button>
          <Button variant="outlined" onClick={() => window.print()} disabled={!inventario.data?.length}>
            Imprimir / PDF
          </Button>
        </Stack>
        {cerrar.isError && <Alert severity="error" sx={{ mt: 2 }}>{cerrar.error.message}</Alert>}
        {cerrar.isSuccess && <Alert severity="success" sx={{ mt: 2 }}>Cierre generado.</Alert>}
      </Paper>

      <Dialog open={confirmarCierre} onClose={() => setConfirmarCierre(false)}>
        <DialogTitle>Confirmar cierre mensual</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 1 }}>
            Se generará el inventario físico de {periodo} con el stock actual.
          </Typography>
          {inventario.data?.length ? (
            <FormControlLabel
              control={<Checkbox checked={sobrescribir} onChange={(event) => setSobrescribir(event.target.checked)} />}
              label="Ya existe un cierre; permitir sobrescribirlo"
            />
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmarCierre(false)}>Cancelar</Button>
          <Button
            variant="contained"
            loading={cerrar.isPending}
            onClick={() => cerrar.mutate(sobrescribir)}
          >
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>

      {inventario.isLoading ? (
        <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
      ) : inventario.isError ? (
        <Alert severity="error">No se pudo cargar el inventario físico.</Alert>
      ) : (
        <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>SKU</TableCell>
                <TableCell>Artículo</TableCell>
                <TableCell>Almacén</TableCell>
                <TableCell align="right">Cantidad</TableCell>
                <TableCell align="right">Valor</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {inventario.data?.map((item) => (
                <TableRow key={`${item.articuloId}-${item.almacenId}`}>
                  <TableCell>{item.sku}</TableCell>
                  <TableCell>{item.articulo}</TableCell>
                  <TableCell>{item.almacen}</TableCell>
                  <TableCell align="right">{item.cantidad}</TableCell>
                  <TableCell align="right">{item.valor}</TableCell>
                </TableRow>
              ))}
              {!inventario.data?.length && (
                <TableRow><TableCell colSpan={5} align="center">No hay cierres para este período.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>
      )}
    </>
  )
}
