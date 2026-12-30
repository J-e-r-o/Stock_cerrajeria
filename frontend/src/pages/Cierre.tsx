import ArrowBack from '@mui/icons-material/ArrowBack'
import { Button, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../api'
import { mes, pesos } from '../format'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'
import { usePorPartes } from '../usePorPartes'

type Almacen = { id: number; nombre: string }
type Linea = {
  periodo: string
  articuloId: number
  sku: string
  articulo: string
  almacenId: number
  almacen: string
  cantidad: number
  valor: number
}

/** Stock saved when a month was closed */
export default function Cierre() {
  const { periodo = '' } = useParams()
  const [almacenId, setAlmacenId] = useState('')

  const almacenes = useQuery({
    queryKey: ['almacenes'],
    queryFn: () => api<Almacen[]>('/api/v1/almacenes'),
  })
  const cierre = useQuery({
    queryKey: ['stock-mensual', periodo, almacenId],
    queryFn: () => api<Linea[]>(
      `/api/v1/stock-mensual?periodo=${periodo}-01${almacenId ? `&almacenId=${almacenId}` : ''}`,
    ),
  })

  const { visibles, mas } = usePorPartes(cierre.data)

  function descargarCsv() {
    const rows = [
      ['Periodo', 'SKU', 'Artículo', 'Almacén', 'Cantidad', 'Valor'],
      ...(cierre.data ?? []).map((item) => [
        item.periodo, item.sku, item.articulo, item.almacen, item.cantidad, item.valor,
      ]),
    ]
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `cierre-mensual-${periodo}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeader
        title={`Cierre de ${mes(periodo)}`}
        action={<Button component={Link} to="/inventario-fisico" startIcon={<ArrowBack />}>Volver</Button>}
      />

      <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 2, displayPrint: 'none' }}>
        <TextField
          label="Almacén"
          select
          size="small"
          value={almacenId}
          onChange={(event) => setAlmacenId(event.target.value)}
          sx={{ width: 220 }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">Todos</MenuItem>
          {almacenes.data?.map((almacen) => (
            <MenuItem key={almacen.id} value={String(almacen.id)}>{almacen.nombre}</MenuItem>
          ))}
        </TextField>
        <Button variant="outlined" onClick={descargarCsv} disabled={!cierre.data?.length}>Descargar planilla</Button>
        <Button variant="outlined" onClick={() => window.print()} disabled={!cierre.data?.length}>Imprimir</Button>
      </Stack>
      <Typography sx={{ display: 'none', displayPrint: 'block', mb: 2 }}>
        Almacén: {almacenes.data?.find((item) => item.id === Number(almacenId))?.nombre ?? 'todos'}
      </Typography>

      {cierre.isError ? (
        <LoadError queries={[cierre]}>No se pudo cargar el cierre.</LoadError>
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
              {cierre.isLoading ? <TableSkeleton columns={5} height={23} /> : visibles?.map((item) => (
                <TableRow key={`${item.articuloId}-${item.almacenId}`}>
                  <TableCell data-label="SKU">{item.sku}</TableCell>
                  <TableCell data-label="Artículo">{item.articulo}</TableCell>
                  <TableCell data-label="Almacén">{item.almacen}</TableCell>
                  <TableCell data-label="Cantidad" align="right">{item.cantidad}</TableCell>
                  <TableCell data-label="Valor" align="right">{pesos(item.valor)}</TableCell>
                </TableRow>
              ))}
              {cierre.data?.length === 0 && (
                <TableRow><TableCell colSpan={5} align="center">
                  {almacenId ? 'Este cierre no tiene datos de ese almacén.' : 'Este mes no tiene cierre.'}
                </TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>
      )}
      {mas}
    </>
  )
}
