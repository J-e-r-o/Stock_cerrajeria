import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  LinearProgress,
  Link as MuiLink,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import { rutaArticulo, usePreciosConfig } from '../articulos'
import Cambio from '../Cambio'
import CampoTexto from '../CampoTexto'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import Splash from '../Splash'
import BarsSkeleton from '../BarsSkeleton'
import TableSkeleton from '../TableSkeleton'
import { fechaHora, hoy, pesos } from '../format'
import { ajustes, sections } from '../sections'
import { toast } from '../toast'
import { usePorPartes } from '../usePorPartes'

type ProductoStock = {
  id: number
  sku: string
  nombre: string
  stock: number
  stockMinimo: number
}

type Dashboard = {
  valorStock: number
  cantidadArticulos: number
  articulosConPocoStock: number
  topProductos: ProductoStock[]
  alertasStock: ProductoStock[]
}

const accesos = [...sections.filter(({ path }) => path !== '/'), ajustes]

export default function Panel() {
  return (
    <>
      <PageHeader />
      <Box
        component="nav"
        aria-label="Accesos"
        sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' }, mb: 3 }}
      >
        {accesos.map(({ path, label, icon, color }) => (
          <Card key={path} sx={{
              bgcolor: color,
              color: '#fff',
              transition: 'transform 150ms ease-out',
              '@media (hover: hover) and (prefers-reduced-motion: no-preference)': { '&:hover': { transform: 'translateY(-2px)' } },
              '&:active': { transform: 'scale(0.98)' },
            }}>
            <CardActionArea
              component={Link}
              to={path}
              sx={{ height: '100%', p: 2, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1, '& svg': { fontSize: 32 } }}
            >
              {icon}
              <Typography variant="button">{label}</Typography>
            </CardActionArea>
          </Card>
        ))}
      </Box>
      <Resumen />
      <FormulasPrecios />
      <GenerarInforme />
    </>
  )
}

function GenerarInforme() {
  const navigate = useNavigate()
  const [desde, setDesde] = useState(() => `${hoy().slice(0, 7)}-01`)
  const [hasta, setHasta] = useState(hoy)

  return (
    <Paper variant="outlined" component="form" sx={{ mt: 3, p: 2 }} onSubmit={(event: FormEvent) => {
      event.preventDefault()
      navigate(`/informe?${new URLSearchParams({ desde, hasta })}`)
    }}>
      <Typography variant="h6" component="h2" sx={{ mb: 2 }}>Informes</Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' } }}>
        <TextField fullWidth required label="Desde" type="date" value={desde} onChange={(event) => setDesde(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField fullWidth required label="Hasta" type="date" value={hasta} onChange={(event) => setHasta(event.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: desde } }} />
        <Button type="submit" variant="contained" sx={{ flexShrink: 0 }}>Generar informe</Button>
      </Stack>
    </Paper>
  )
}

function FormulasPrecios() {
  const queryClient = useQueryClient()
  const [tarjeta, setTarjeta] = useState('')
  const [efectivo, setEfectivo] = useState('')
  const config = usePreciosConfig()
  const { formulaTarjeta, formulaEfectivo, cotizacionDolar, cotizacionActualizada } = config.data ?? {}
  // Only when they change: the dollar does it by itself, and would delete what is being typed
  useEffect(() => {
    // On screen with a comma, as every number. The API uses a point
    if (formulaTarjeta) setTarjeta(formulaTarjeta.replaceAll('.', ','))
    if (formulaEfectivo) setEfectivo(formulaEfectivo.replaceAll('.', ','))
  }, [formulaTarjeta, formulaEfectivo])
  const save = useMutation({
    mutationFn: () => api<unknown>('/api/v1/configuracion/precios', {
      method: 'PUT', body: JSON.stringify({
        formulaTarjeta: tarjeta.replaceAll(',', '.'),
        formulaEfectivo: efectivo.replaceAll(',', '.'),
      }),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['precios-config'] })
      queryClient.invalidateQueries({ queryKey: ['articulos'] })
      toast('Cambios guardados y precios actualizados')
    },
  })

  if (config.isError) return <LoadError queries={[config]}>No se pudieron cargar las fórmulas.</LoadError>
  return (
    <Paper variant="outlined" component="form" sx={{ mt: 3, p: 2 }} onSubmit={(event: FormEvent) => { event.preventDefault(); save.mutate() }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1 }}>Precios de venta y dólar</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Use <strong>compra</strong> para el precio de compra, y +, -, *, /. Al guardar se recalculan los precios de venta de todos los artículos, salvo los modificados manualmente.
      </Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'flex-start' } }}>
        <CampoTexto fullWidth required label="Precio de venta con tarjeta" value={tarjeta} onChange={(event) => setTarjeta(event.target.value)} />
        <CampoTexto fullWidth required label="Precio de venta con efectivo" value={efectivo} onChange={(event) => setEfectivo(event.target.value)} />
        <Button type="submit" variant="contained" loading={save.isPending} disabled={!config.data} sx={{ flexShrink: 0, minHeight: { md: 56 } }}>Guardar</Button>
      </Stack>
      {config.data && (
        <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
          {cotizacionDolar ? <>Dólar: <strong><Cambio>{pesos(cotizacionDolar)}</Cambio></strong>. </> : 'Todavía no se pudo obtener la cotización del dólar. '}
          Es el precio de venta del <MuiLink href="https://www.brou.com.uy/cotizaciones" target="_blank" rel="noreferrer">BROU</MuiLink>
          {cotizacionActualizada && ` (${fechaHora(cotizacionActualizada)})`}.
        </Typography>
      )}
    </Paper>
  )
}

function Resumen() {
  const entering = !!useLocation().state?.entering
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/api/v1/dashboard'),
  })

  const data = dashboard.data
  const { visibles, mas } = usePorPartes(data?.alertasStock)
  // The articles that come in after the first load are highlighted too
  const [inicial, setInicial] = useState(data)
  if (!inicial && data) setInicial(data)
  const nuevo = data !== inicial

  if (dashboard.isError) {
    return <LoadError queries={[dashboard]}>No se pudo cargar el panel.</LoadError>
  }

  const maxTopStock = Math.max(...(data?.topProductos.map((producto) => producto.stock) ?? []), 1)

  return (
    <>
      <Splash open={entering && dashboard.isLoading} />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <Metric title="Valor del stock" value={data && pesos(data.valorStock)} />
        <Metric title="Artículos" value={data?.cantidadArticulos} />
        <Metric title="Con poco stock" value={data?.articulosConPocoStock} to="/reposicion" alert={!!data?.articulosConPocoStock} />
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <Card variant="outlined" sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>Top 5 por stock</Typography>
            <Stack spacing={2}>
              {!data ? <BarsSkeleton /> : data.topProductos.map((producto) => (
                <Box key={producto.id}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
                    <Typography variant="body2"><Cambio nuevo={nuevo}>{producto.nombre}</Cambio></Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}><Cambio>{producto.stock}</Cambio></Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={producto.stock / maxTopStock * 100} sx={{ mt: 0.5 }} />
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>

        <Card variant="outlined" sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>Alertas de stock</Typography>
            {data?.alertasStock.length === 0 ? (
              <Typography color="textSecondary">No hay artículos por debajo del mínimo.</Typography>
            ) : (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>SKU</TableCell>
                    <TableCell>Artículo</TableCell>
                    <TableCell align="right">Stock</TableCell>
                    <TableCell align="right">Mínimo</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {!data ? <TableSkeleton columns={4} /> : visibles?.map((producto) => (
                    <TableRow key={producto.id}>
                      <TableCell><Cambio nuevo={nuevo}>{producto.sku}</Cambio></TableCell>
                      <TableCell><MuiLink component={Link} to={rutaArticulo(producto.sku)} state={{ volver: '/' }}><Cambio nuevo={nuevo}>{producto.nombre}</Cambio></MuiLink></TableCell>
                      <TableCell align="right"><Cambio nuevo={nuevo}>{producto.stock}</Cambio></TableCell>
                      <TableCell align="right"><Cambio nuevo={nuevo}>{producto.stockMinimo}</Cambio></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {mas}
          </CardContent>
        </Card>
      </Stack>
    </>
  )
}

function Metric({ title, value, to, alert }: { title: string; value?: string | number; to?: string; alert?: boolean }) {
  const content = (
    <CardContent>
      <Typography color="textSecondary" variant="body2">{title}</Typography>
      <Typography variant="h5" component="p" sx={{ mt: 1, ...(alert && { color: 'error.main' }) }}>{value === undefined ? <Skeleton width="60%" /> : <Cambio>{value}</Cambio>}</Typography>
    </CardContent>
  )
  return (
    <Card variant="outlined" sx={{ flex: 1, minWidth: 180, ...(alert && { borderColor: 'error.main' }) }}>
      {to ? <CardActionArea component={Link} to={to} sx={{ height: '100%' }}>{content}</CardActionArea> : content}
    </Card>
  )
}
