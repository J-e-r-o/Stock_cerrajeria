import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Link,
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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router'
import { api } from '../api'
import { fecha, hoy, mes, pesos } from '../format'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'
import { usePorPartes } from '../usePorPartes'
import { toast } from '../toast'
import ProgramarCierre, { type Programacion } from './ProgramarCierre'

export type Cierre = { periodo: string; cantidad: number; valor: number; cerrado?: string }

/** Next date with that day of the month: this month, or the next one if it went by or is already closed */
function proximoCierre(dia: number, yaCerrado: boolean) {
  const [anio, mesHoy, diaHoy] = hoy().split('-').map(Number)
  // Day 0 is the last one of the month before
  const enMes = (indice: number) => new Date(anio, indice, Math.min(dia, new Date(anio, indice + 1, 0).getDate()))
  const este = enMes(mesHoy - 1)
  return (yaCerrado || este.getDate() < diaHoy ? enMes(mesHoy) : este).toLocaleDateString('sv-SE')
}

export default function InventarioFisico() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [confirmarCierre, setConfirmarCierre] = useState(false)
  const [sobrescribir, setSobrescribir] = useState(false)
  const [programar, setProgramar] = useState(false)

  const cierres = useQuery({
    queryKey: ['stock-mensual'],
    queryFn: () => api<Cierre[]>('/api/v1/stock-mensual/cierres'),
  })
  const { visibles, mas } = usePorPartes(cierres.data)
  const programacion = useQuery({
    queryKey: ['cierre-programado'],
    queryFn: () => api<Programacion>('/api/v1/stock-mensual/programacion'),
  })
  const dia = programacion.data?.dia
  // It saves today's stock, so only the current month makes sense
  const mesActual = hoy().slice(0, 7)
  const yaCerrado = !!cierres.data?.some(({ periodo }) => periodo.startsWith(mesActual))

  function cerrarDialogo() {
    setConfirmarCierre(false)
    setSobrescribir(false)
  }

  const cerrar = useMutation({
    mutationFn: () => api(
      `/api/v1/stock-mensual/cierre?periodo=${mesActual}-01&sobrescribir=${sobrescribir}`,
      { method: 'POST' },
    ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stock-mensual'] })
      toast('Cierre guardado')
      navigate(`/inventario-fisico/${mesActual}`)
    },
  })

  return (
    <>
      <PageHeader
        action={(
          <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 1 }}>
            <Button variant="outlined" disabled={!programacion.data} onClick={() => setProgramar(true)}>Programar cierre</Button>
            <Button variant="contained" disabled={!cierres.data} onClick={() => setConfirmarCierre(true)}>Generar cierre del mes</Button>
          </Stack>
        )}
      />
      <LoadError queries={[programacion]}>No se pudo consultar el cierre programado.</LoadError>
      {/* Always there: appearing later it would push down the row someone is about to touch */}
      {!programacion.isError && !cierres.isError && (programacion.data && cierres.data ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          {dia
            ? <>Próximo cierre programado: <strong>{fecha(proximoCierre(dia, yaCerrado))}</strong> a las <strong>23:50</strong></>
            : 'No hay un cierre programado.'}
        </Alert>
      ) : <Skeleton variant="rounded" height={48} sx={{ mb: 2 }} />)}
      <ProgramarCierre open={programar} programado={dia ?? null} onClose={() => setProgramar(false)} />

      <Dialog open={confirmarCierre} onClose={cerrarDialogo}>
        <DialogTitle>¿Generar el cierre?</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 1 }}>
            Se guardará el stock de hoy como cierre de {mes(mesActual)}. Conviene hacerlo el último día del mes.
          </Typography>
          {yaCerrado && (
            <FormControlLabel
              control={<Checkbox checked={sobrescribir} onChange={(event) => setSobrescribir(event.target.checked)} />}
              label="Este mes ya tiene un cierre. Reemplazarlo."
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={cerrarDialogo}>Cancelar</Button>
          <Button
            variant="contained"
            loading={cerrar.isPending}
            disabled={yaCerrado && !sobrescribir}
            onClick={() => cerrar.mutate()}
          >
            Generar cierre
          </Button>
        </DialogActions>
      </Dialog>

      {cierres.isError ? (
        <LoadError queries={[cierres]}>No se pudieron cargar los cierres.</LoadError>
      ) : (
        <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Mes</TableCell>
                <TableCell align="right">Unidades</TableCell>
                <TableCell align="right">Valor</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {cierres.isLoading ? <TableSkeleton columns={3} height={23} /> : visibles?.map(({ periodo, cantidad, valor }) => (
                <TableRow key={periodo} sx={{ position: 'relative' }}>
                  <TableCell data-label="Mes">
                    {/* The ::after makes the whole row open it */}
                    <Link
                      component={RouterLink}
                      to={`/inventario-fisico/${periodo.slice(0, 7)}`}
                      sx={{ display: 'inline-block', fontWeight: 600, '&::first-letter': { textTransform: 'uppercase' }, '&::after': { content: '""', position: 'absolute', inset: 0 } }}
                    >
                      {mes(periodo.slice(0, 7))}
                    </Link>
                  </TableCell>
                  <TableCell data-label="Unidades" align="right">{cantidad}</TableCell>
                  <TableCell data-label="Valor" align="right">{pesos(valor)}</TableCell>
                </TableRow>
              ))}
              {cierres.data?.length === 0 && (
                <TableRow><TableCell colSpan={3} align="center">
                  Todavía no hay cierres. Use "Generar cierre del mes" para guardar el primero.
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
