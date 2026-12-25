import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'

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

export default function Panel() {
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<Dashboard>('/api/v1/dashboard'),
  })

  if (dashboard.isLoading) {
    return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>
  }

  if (dashboard.isError || !dashboard.data) {
    return <Alert severity="error">No se pudo cargar el panel.</Alert>
  }

  const data = dashboard.data
  const maxTopStock = Math.max(...data.topProductos.map((producto) => producto.stock), 1)

  return (
    <>
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>Panel</Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 3 }}>
        <Metric title="Valor del stock" value={new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(data.valorStock)} />
        <Metric title="Artículos" value={String(data.cantidadArticulos)} />
        <Metric title="Con poco stock" value={String(data.articulosConPocoStock)} />
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <Card variant="outlined" sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>Top 5 por stock</Typography>
            <Stack spacing={2}>
              {data.topProductos.map((producto) => (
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
            {data.alertasStock.length === 0 ? (
              <Typography color="text.secondary">No hay artículos por debajo del mínimo.</Typography>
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
                  {data.alertasStock.map((producto) => (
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

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <Card variant="outlined" sx={{ flex: 1, minWidth: 180 }}>
      <CardContent>
        <Typography color="text.secondary" variant="body2">{title}</Typography>
        <Typography variant="h5" sx={{ mt: 1 }}>{value}</Typography>
      </CardContent>
    </Card>
  )
}
