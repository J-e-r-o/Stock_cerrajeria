import {
  Alert,
  Box,
  Button,
  LinearProgress,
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
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../api'
import FilterButton from '../FilterButton'
import PageHeader from '../PageHeader'
import BarsSkeleton from '../BarsSkeleton'
import TableSkeleton from '../TableSkeleton'
import { fecha, hoy, pesos } from '../format'

type CategoriaValor = { categoria: string; cantidad: number; valor: number }
type CategoriaCantidad = { categoria: string; cantidad: number }
type MovimientoValor = { tipo: string; cantidad: number; valor: number }
type Informes = {
  ventasPorCategoria: CategoriaValor[]
  distribucionStockPorCategoria: CategoriaCantidad[]
  entradasYSalidas: MovimientoValor[]
}

export default function Informes() {
  const [desde, setDesde] = useState(() => `${hoy().slice(0, 7)}-01`)
  const [hasta, setHasta] = useState(hoy)
  const informes = useQuery({
    queryKey: ['informes', desde, hasta],
    queryFn: () => api<Informes>(`/api/v1/informes?desde=${desde}&hasta=${hasta}`),
  })

  function descargarCsv() {
    if (!informes.data) return
    const rows: Array<Array<string | number>> = [
      ['Sección', 'Nombre', 'Cantidad', 'Valor'],
      ...informes.data.ventasPorCategoria.map((item) => ['Ventas por categoría', item.categoria, item.cantidad, item.valor]),
      ...informes.data.distribucionStockPorCategoria.map((item) => ['Distribución de stock', item.categoria, item.cantidad, '']),
      ...informes.data.entradasYSalidas.map((item) => ['Entradas y salidas', item.tipo, item.cantidad, item.valor]),
    ]
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `informes-${desde}-${hasta}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const data = informes.data
  const maxStock = Math.max(...(data?.distribucionStockPorCategoria.map((item) => item.cantidad) ?? []), 1)

  return (
    <>
      <PageHeader />
      <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 2, displayPrint: 'none' }}>
        <FilterButton restore={() => { setDesde(desde); setHasta(hasta) }}>
          <TextField label="Desde" type="date" value={desde} onChange={(event) => setDesde(event.target.value)} />
          <TextField label="Hasta" type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} />
        </FilterButton>
        <Button variant="outlined" onClick={descargarCsv} disabled={!data}>Descargar planilla</Button>
        <Button variant="outlined" onClick={() => window.print()} disabled={!data}>Imprimir</Button>
      </Stack>
      <Typography sx={{ mb: 2 }}>Del <strong>{fecha(desde)}</strong> al <strong>{fecha(hasta)}</strong></Typography>

      {informes.isError ? <Alert severity="error">No se pudieron cargar los informes.</Alert> : (
        <>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>Ventas por categoría</Typography>
              <Table size="small">
                <TableHead><TableRow><TableCell>Categoría</TableCell><TableCell align="right">Cantidad</TableCell><TableCell align="right">Valor</TableCell></TableRow></TableHead>
                <TableBody>
                  {!data ? <TableSkeleton columns={3} rows={3} /> : data.ventasPorCategoria.map((item) => (
                    <TableRow key={item.categoria}>
                      <TableCell>{item.categoria}</TableCell><TableCell align="right">{item.cantidad}</TableCell><TableCell align="right">{pesos(item.valor)}</TableCell>
                    </TableRow>
                  ))}
                  {data?.ventasPorCategoria.length === 0 && (
                    <TableRow><TableCell colSpan={3} align="center">No hay ventas en este período.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2, flex: 1 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>Distribución de stock por categoría</Typography>
              <Stack spacing={2}>
                {!data ? <BarsSkeleton /> : data.distribucionStockPorCategoria.map((item) => (
                  <Box key={item.categoria}>
                    <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                      <Typography variant="body2">{item.categoria}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.cantidad}</Typography>
                    </Stack>
                    <LinearProgress variant="determinate" value={item.cantidad / maxStock * 100} sx={{ mt: 0.5 }} />
                  </Box>
                ))}
                {data?.distribucionStockPorCategoria.length === 0 && <Typography color="textSecondary">No hay stock cargado.</Typography>}
              </Stack>
            </Paper>
          </Stack>

          <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>Entradas y salidas por precio</Typography>
            <Table size="small">
              <TableHead><TableRow><TableCell>Tipo</TableCell><TableCell align="right">Cantidad</TableCell><TableCell align="right">Valor</TableCell></TableRow></TableHead>
              <TableBody>
                {!data ? <TableSkeleton columns={3} rows={2} /> : data.entradasYSalidas.map((item) => (
                  <TableRow key={item.tipo}>
                    <TableCell>{item.tipo}</TableCell><TableCell align="right">{item.cantidad}</TableCell><TableCell align="right">{pesos(item.valor)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </>
      )}
    </>
  )
}
