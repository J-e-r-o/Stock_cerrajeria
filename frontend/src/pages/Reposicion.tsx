import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined'
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'

type AlertaReposicion = {
  articuloId: number
  sku: string
  nombre: string
  marca?: string
  color?: string
  tipo: 'SIN_STOCK' | 'STOCK_BAJO'
  stock: number
  stockMinimo: number
  cantidadSugerida: number
}

type SugerenciaCompra = {
  articuloId: number
  sku: string
  nombre: string
  proveedor: string
  plazoEntregaDias: number
  demandaDiaria: number
  puntoReposicion: number
  stockObjetivo: number
  stockActual: number
  cantidadComprar: number
  diasFrecuenciaEstimada: number
}

export default function Reposicion() {
  const alertas = useQuery({
    queryKey: ['reposicion'],
    queryFn: () => api<AlertaReposicion[]>('/api/v1/reposicion'),
  })
  const sugerencias = useQuery({
    queryKey: ['reposicion-sugerencias'],
    queryFn: () => api<SugerenciaCompra[]>('/api/v1/reposicion/sugerencias'),
  })

  function descargarCsv() {
    const rows = [
      ['SKU', 'Artículo', 'Marca', 'Color', 'Estado', 'Stock', 'Stock mínimo', 'Cantidad sugerida'],
      ...(alertas.data ?? []).map((item) => [
        item.sku, item.nombre, item.marca ?? '', item.color ?? '',
        item.tipo === 'SIN_STOCK' ? 'Sin stock' : 'Stock bajo',
        item.stock, item.stockMinimo, item.cantidadSugerida,
      ]),
    ]
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'alertas-reposicion.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  if (alertas.isLoading || sugerencias.isLoading) {
    return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
  }
  if (alertas.isError || !alertas.data || sugerencias.isError || !sugerencias.data) {
    return <Alert severity="error">No se pudieron cargar las alarmas de reposición.</Alert>
  }

  const sinStock = alertas.data.filter((item) => item.tipo === 'SIN_STOCK').length
  const stockBajo = alertas.data.filter((item) => item.tipo === 'STOCK_BAJO').length

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">Reposición / compras</Typography>
        <Button variant="outlined" onClick={descargarCsv} disabled={!alertas.data.length}>
          Descargar CSV
        </Button>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <WarningAmberOutlined color="error" />
            <Box><Typography variant="body2" color="text.secondary">Sin stock</Typography><Typography variant="h5">{sinStock}</Typography></Box>
          </Stack>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <ShoppingCartOutlined color="warning" />
            <Box><Typography variant="body2" color="text.secondary">Stock bajo</Typography><Typography variant="h5">{stockBajo}</Typography></Box>
          </Stack>
        </Paper>
      </Stack>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Estado</TableCell>
              <TableCell>SKU</TableCell>
              <TableCell>Artículo</TableCell>
              <TableCell>Marca</TableCell>
              <TableCell>Color</TableCell>
              <TableCell align="right">Stock</TableCell>
              <TableCell align="right">Stock mínimo</TableCell>
              <TableCell align="right">Cantidad sugerida</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {alertas.data.map((item) => (
              <TableRow key={item.articuloId}>
                <TableCell>
                  <Chip
                    size="small"
                    label={item.tipo === 'SIN_STOCK' ? 'Sin stock' : 'Stock bajo'}
                    color={item.tipo === 'SIN_STOCK' ? 'error' : 'warning'}
                  />
                </TableCell>
                <TableCell>{item.sku}</TableCell>
                <TableCell>{item.nombre}</TableCell>
                <TableCell>{item.marca ?? '-'}</TableCell>
                <TableCell>{item.color ?? '-'}</TableCell>
                <TableCell align="right">{item.stock}</TableCell>
                <TableCell align="right">{item.stockMinimo}</TableCell>
                <TableCell align="right">{item.cantidadSugerida}</TableCell>
              </TableRow>
            ))}
            {!alertas.data.length && (
              <TableRow><TableCell colSpan={8} align="center">No hay artículos sin stock ni con stock bajo.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      <Typography variant="h5" component="h2" sx={{ mt: 4, mb: 2 }}>Próxima compra</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Estimativo basado en ventas de los últimos 90 días. Punto de reposición y stock objetivo usan:
        demanda diaria × plazo de entrega + stock mínimo.
      </Typography>
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>SKU</TableCell>
              <TableCell>Artículo</TableCell>
              <TableCell>Proveedor</TableCell>
              <TableCell align="right">Demanda/día</TableCell>
              <TableCell align="right">Plazo</TableCell>
              <TableCell align="right">Punto reposición</TableCell>
              <TableCell align="right">Stock objetivo</TableCell>
              <TableCell align="right">Stock actual</TableCell>
              <TableCell align="right">Comprar</TableCell>
              <TableCell align="right">Frecuencia aprox. (días)</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sugerencias.data.map((item) => (
              <TableRow key={item.articuloId}>
                <TableCell>{item.sku}</TableCell>
                <TableCell>{item.nombre}</TableCell>
                <TableCell>{item.proveedor}</TableCell>
                <TableCell align="right">{item.demandaDiaria}</TableCell>
                <TableCell align="right">{item.plazoEntregaDias}</TableCell>
                <TableCell align="right">{item.puntoReposicion}</TableCell>
                <TableCell align="right">{item.stockObjetivo}</TableCell>
                <TableCell align="right">{item.stockActual}</TableCell>
                <TableCell align="right">{item.cantidadComprar}</TableCell>
                <TableCell align="right">{item.diasFrecuenciaEstimada}</TableCell>
              </TableRow>
            ))}
            {!sugerencias.data.length && (
              <TableRow><TableCell colSpan={10} align="center">No hay artículos que hayan alcanzado su punto de reposición con datos suficientes.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
    </>
  )
}
