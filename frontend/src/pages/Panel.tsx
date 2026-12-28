import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  LinearProgress,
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
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { api } from '../api'
import PageHeader from '../PageHeader'
import Splash from '../Splash'
import BarsSkeleton from '../BarsSkeleton'
import TableSkeleton from '../TableSkeleton'
import { pesos } from '../format'
import { ajustes, sections } from '../sections'
import { InformesContenido } from './Informes'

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
      <Typography variant="h5" sx={{ mt: 4, mb: 2 }}>Informes</Typography>
      <InformesContenido />
    </>
  )
}

function FormulasPrecios() {
  const [tarjeta, setTarjeta] = useState('')
  const [efectivo, setEfectivo] = useState('')
  const config = useQuery({
    queryKey: ['precios-config'],
    queryFn: () => api<{ formulaTarjeta: string; formulaEfectivo: string }>('/api/v1/configuracion/precios'),
  })
  useEffect(() => {
    if (config.data) {
      setTarjeta(config.data.formulaTarjeta)
      setEfectivo(config.data.formulaEfectivo)
    }
  }, [config.data])

  async function guardar() {
    await api('/api/v1/configuracion/precios', {
      method: 'PUT',
      body: JSON.stringify({ formulaTarjeta: tarjeta, formulaEfectivo: efectivo }),
    })
  }

  return (
    <Card variant="outlined" sx={{ mt: 3, p: 2 }}>
      <Typography variant="h6" sx={{ mb: 1 }}>Fórmulas de precios de venta</Typography>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Usá <strong>precioCompra</strong> (también acepta <strong>compra</strong>) y operaciones +, -, *, /.
      </Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <TextField fullWidth label="Precio de venta con tarjeta" value={tarjeta} onChange={(event) => setTarjeta(event.target.value)} />
        <TextField fullWidth label="Precio de venta con efectivo" value={efectivo} onChange={(event) => setEfectivo(event.target.value)} />
        <Button variant="contained" onClick={guardar} disabled={config.isLoading || !tarjeta || !efectivo}>Guardar</Button>
      </Stack>
    </Card>
  )
}

function Resumen() {
  const entering = !!useLocation().state?.entering
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/api/v1/dashboard'),
  })

  if (dashboard.isError) {
    return <Alert severity="error">No se pudo cargar el panel.</Alert>
  }

  const data = dashboard.data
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
                    <Typography variant="body2">{producto.nombre}</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{producto.stock}</Typography>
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
                    <TableCell>Código</TableCell>
                    <TableCell>Artículo</TableCell>
                    <TableCell align="right">Stock</TableCell>
                    <TableCell align="right">Mínimo</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {!data ? <TableSkeleton columns={4} /> : data.alertasStock.map((producto) => (
                    <TableRow key={producto.id}>
                      <TableCell>{producto.sku}</TableCell>
                      <TableCell>{producto.nombre}</TableCell>
                      <TableCell align="right">{producto.stock}</TableCell>
                      <TableCell align="right">{producto.stockMinimo}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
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
      <Typography variant="h5" component="p" sx={{ mt: 1, ...(alert && { color: 'error.main' }) }}>{value ?? <Skeleton width="60%" />}</Typography>
    </CardContent>
  )
  return (
    <Card variant="outlined" sx={{ flex: 1, minWidth: 180, ...(alert && { borderColor: 'error.main' }) }}>
      {to ? <CardActionArea component={Link} to={to}>{content}</CardActionArea> : content}
    </Card>
  )
}
