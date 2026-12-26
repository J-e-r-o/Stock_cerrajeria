import {
  Alert,
  Button,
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
import FilterButton from '../FilterButton'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'
import { toast } from '../toast'
import { hoy, mes, pesos } from '../format'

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

export default function InventarioFisico() {
  const queryClient = useQueryClient()
  const [periodo, setPeriodo] = useState(() => hoy().slice(0, 7))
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
      toast('El cierre quedó guardado')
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
      <PageHeader
        action={<Button variant="contained" onClick={() => setConfirmarCierre(true)}>Generar cierre del mes</Button>}
      />

      <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 2, displayPrint: 'none' }}>
        <FilterButton restore={() => { setPeriodo(periodo); setAlmacenId(almacenId) }}>
          <TextField
            label="Mes"
            type="month"
            value={periodo}
            onChange={(event) => setPeriodo(event.target.value)}
          />
          <TextField
            label="Almacén"
            select
            value={almacenId}
            onChange={(event) => setAlmacenId(event.target.value)}
          >
            <MenuItem value="">Todos</MenuItem>
            {almacenes.data?.map((almacen) => (
              <MenuItem key={almacen.id} value={almacen.id}>{almacen.nombre}</MenuItem>
            ))}
          </TextField>
        </FilterButton>
        <Button variant="outlined" onClick={descargarCsv} disabled={!inventario.data?.length}>Descargar planilla</Button>
        <Button variant="outlined" onClick={() => window.print()} disabled={!inventario.data?.length}>Imprimir</Button>
      </Stack>
      <Typography sx={{ mb: 2 }}>
        Cierre de <strong>{mes(periodo)}</strong>, {almacenId ? almacenes.data?.find((item) => item.id === Number(almacenId))?.nombre : 'todos los almacenes'}
      </Typography>

      <Dialog open={confirmarCierre} onClose={() => setConfirmarCierre(false)}>
        <DialogTitle>¿Generar el cierre?</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 1 }}>
            Se va a guardar el stock de hoy como cierre de {mes(periodo)}. Conviene hacerlo el último día del mes.
          </Typography>
          {inventario.data?.length ? (
            <FormControlLabel
              control={<Checkbox checked={sobrescribir} onChange={(event) => setSobrescribir(event.target.checked)} />}
              label="Ese mes ya tiene un cierre. Quiero reemplazarlo."
            />
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmarCierre(false)}>Cancelar</Button>
          <Button
            variant="contained"
            loading={cerrar.isPending}
            disabled={!!inventario.data?.length && !sobrescribir}
            onClick={() => cerrar.mutate(sobrescribir)}
          >
            Generar cierre
          </Button>
        </DialogActions>
      </Dialog>

      {inventario.isError ? (
        <Alert severity="error">No se pudo cargar el inventario físico.</Alert>
      ) : (
        <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Código</TableCell>
                <TableCell>Artículo</TableCell>
                <TableCell>Almacén</TableCell>
                <TableCell align="right">Cantidad</TableCell>
                <TableCell align="right">Valor</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {inventario.isLoading ? <TableSkeleton columns={5} height={23} /> : inventario.data?.map((item) => (
                <TableRow key={`${item.articuloId}-${item.almacenId}`}>
                  <TableCell data-label="Código">{item.sku}</TableCell>
                  <TableCell data-label="Artículo">{item.articulo}</TableCell>
                  <TableCell data-label="Almacén">{item.almacen}</TableCell>
                  <TableCell data-label="Cantidad" align="right">{item.cantidad}</TableCell>
                  <TableCell data-label="Valor" align="right">{pesos(item.valor)}</TableCell>
                </TableRow>
              ))}
              {inventario.data?.length === 0 && (
                <TableRow><TableCell colSpan={5} align="center">No hay cierres para este período.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>
      )}
    </>
  )
}
