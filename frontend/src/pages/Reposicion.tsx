import {
  Box,
  Button,
  Chip,
  Link,
  Pagination,
  Paper,
  Skeleton,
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
import { useState, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { api } from '../api'
import { rutaArticulo } from '../articulos'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'

type AlertaReposicion = {
  articuloId: number
  sku: string
  nombre: string
  marca?: string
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

type Columna = { label: string; align?: 'right'; value: (item: SugerenciaCompra) => ReactNode }

const enlace = ({ sku, nombre }: { sku: string; nombre: string }) => (
  <Link component={RouterLink} to={rutaArticulo(sku)} state={{ volver: '/reposicion' }}>{nombre}</Link>
)

const COLUMNAS: Columna[] = [
  { label: 'SKU', value: (item) => item.sku },
  { label: 'Artículo', value: (item) => enlace(item) },
  { label: 'Proveedor', value: (item) => item.proveedor },
  { label: 'Quedan', align: 'right', value: (item) => item.stockActual },
  { label: 'Comprar', align: 'right', value: (item) => <strong>{item.cantidadComprar}</strong> },
  { label: 'Demora (días)', align: 'right', value: (item) => item.plazoEntregaDias },
]
const POR_PAGINA = 10

export default function Reposicion() {
  const [paginaAlertas, setPaginaAlertas] = useState(1)
  const [paginaSugerencias, setPaginaSugerencias] = useState(1)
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
      ['Tipo', 'SKU', 'Artículo', 'Marca', 'Estado', 'Stock', 'Stock mínimo', 'Cantidad para mínimo',
        'Proveedor', 'Demanda diaria', 'Plazo (días)', 'Punto de reposición', 'Stock objetivo', 'Comprar', 'Frecuencia estimada (días)'],
      ...(alertas.data ?? []).map((item) => [
        'Alerta', item.sku, item.nombre, item.marca ?? '',
        item.tipo === 'SIN_STOCK' ? 'Sin stock' : 'Stock bajo',
        item.stock, item.stockMinimo, item.cantidadSugerida,
        '', '', '', '', '', '', '',
      ]),
      ...(sugerencias.data ?? []).map((item) => [
        'Compra sugerida', item.sku, item.nombre, '',
        '', item.stockActual, '', '',
        item.proveedor, item.demandaDiaria, item.plazoEntregaDias, item.puntoReposicion,
        item.stockObjetivo, item.cantidadComprar, item.diasFrecuenciaEstimada,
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

  if (alertas.isError || sugerencias.isError) {
    return <LoadError queries={[alertas, sugerencias]}>No se pudieron cargar las alertas de reposición.</LoadError>
  }

  const sinStock = alertas.data?.filter((item) => item.tipo === 'SIN_STOCK').length
  const stockBajo = alertas.data?.filter((item) => item.tipo === 'STOCK_BAJO').length
  const paginasAlertas = Math.max(1, Math.ceil((alertas.data?.length ?? 0) / POR_PAGINA))
  const paginasSugerencias = Math.max(1, Math.ceil((sugerencias.data?.length ?? 0) / POR_PAGINA))
  const alertasPagina = alertas.data?.slice((Math.min(paginaAlertas, paginasAlertas) - 1) * POR_PAGINA, Math.min(paginaAlertas, paginasAlertas) * POR_PAGINA)
  const sugerenciasPagina = sugerencias.data?.slice((Math.min(paginaSugerencias, paginasSugerencias) - 1) * POR_PAGINA, Math.min(paginaSugerencias, paginasSugerencias) * POR_PAGINA)

  return (
    <>
      <PageHeader
        action={<Button variant="outlined" onClick={descargarCsv} disabled={!alertas.data?.length}>Descargar planilla</Button>}
      />

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <WarningAmberOutlined color="error" />
            <Box><Typography variant="body2" color="textSecondary">Sin stock</Typography><Typography variant="h5">{sinStock ?? <Skeleton />}</Typography></Box>
          </Stack>
        </Paper>
        <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <ShoppingCartOutlined color="warning" />
            <Box><Typography variant="body2" color="textSecondary">Stock bajo</Typography><Typography variant="h5">{stockBajo ?? <Skeleton />}</Typography></Box>
          </Stack>
        </Paper>
      </Stack>

      <Typography variant="h5" component="h2" sx={{ mb: 2 }}>Artículos con poco stock</Typography>
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Estado</TableCell>
              <TableCell>SKU</TableCell>
              <TableCell>Artículo</TableCell>
              <TableCell>Marca</TableCell>
              <TableCell align="right">Quedan</TableCell>
              <TableCell align="right">Mínimo</TableCell>
              <TableCell align="right">Faltan</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {!alertas.data ? <TableSkeleton columns={7} height={24} /> : alertasPagina?.map((item) => (
              <TableRow key={item.articuloId}>
                <TableCell data-label="Estado">
                  <Chip
                    size="small"
                    label={item.tipo === 'SIN_STOCK' ? 'Sin stock' : 'Stock bajo'}
                    color={item.tipo === 'SIN_STOCK' ? 'error' : 'warning'}
                  />
                </TableCell>
                <TableCell data-label="SKU">{item.sku}</TableCell>
                <TableCell data-label="Artículo">{enlace(item)}</TableCell>
                <TableCell data-label="Marca">{item.marca ?? '-'}</TableCell>
                <TableCell data-label="Quedan" align="right">{item.stock}</TableCell>
                <TableCell data-label="Mínimo" align="right">{item.stockMinimo || 'Sin mínimo'}</TableCell>
                <TableCell data-label="Faltan" align="right">{item.stockMinimo ? item.cantidadSugerida : '-'}</TableCell>
              </TableRow>
            ))}
            {alertas.data?.length === 0 && (
              <TableRow><TableCell colSpan={7} align="center">No hay artículos sin stock ni con stock bajo.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
      {(alertas.data?.length ?? 0) > POR_PAGINA && (
        <Stack sx={{ alignItems: 'center', mt: 2 }}>
          <Pagination count={paginasAlertas} page={Math.min(paginaAlertas, paginasAlertas)} onChange={(_, value) => setPaginaAlertas(value)} />
        </Stack>
      )}

      <Typography variant="h5" component="h2" sx={{ mt: 4, mb: 2 }}>Compras sugeridas</Typography>
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              {COLUMNAS.map(({ label, align }) => <TableCell key={label} align={align}>{label}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {!sugerencias.data ? <TableSkeleton columns={COLUMNAS.length} height={23} /> : sugerenciasPagina?.map((item) => (
              <TableRow key={item.articuloId}>
                {COLUMNAS.map(({ label, align, value }) => (
                  <TableCell key={label} data-label={label} align={align}>{value(item)}</TableCell>
                ))}
              </TableRow>
            ))}
            {sugerencias.data?.length === 0 && (
              <TableRow><TableCell colSpan={COLUMNAS.length} align="center">No hay compras sugeridas, o todavía no hay ventas suficientes para calcularlas.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
      {(sugerencias.data?.length ?? 0) > POR_PAGINA && (
        <Stack sx={{ alignItems: 'center', mt: 2 }}>
          <Pagination count={paginasSugerencias} page={Math.min(paginaSugerencias, paginasSugerencias)} onChange={(_, value) => setPaginaSugerencias(value)} />
        </Stack>
      )}
    </>
  )
}
