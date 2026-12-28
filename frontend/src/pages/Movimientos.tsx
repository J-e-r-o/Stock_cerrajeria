import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  Typography,
} from '@mui/material'
import BuildOutlined from '@mui/icons-material/BuildOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined'
import PointOfSaleOutlined from '@mui/icons-material/PointOfSaleOutlined'
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined'
import SwapHoriz from '@mui/icons-material/SwapHoriz'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api'
import FormDialog from '../FormDialog'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'
import { toast } from '../toast'

type Movimiento = {
  id: number
  fecha: string
  tipo: string
  almacenOrigenId?: number
  almacenDestinoId?: number
  descripcion?: string
  advertencia?: string
}

type Almacen = { id: number; codigo: string; nombre: string }
type Articulo = { id: number; sku: string; nombre: string }

// Each type asks only for the warehouses the API accepts for it
type Tipo = { label: string; ayuda: string; icon: ReactNode; origen?: string; destino?: string }
const tipos: Record<string, Tipo> = {
  entrada: { label: 'Entrada', ayuda: 'Llegó mercadería', icon: <LocalShippingOutlined />, destino: '¿A qué almacén entra?' },
  venta: { label: 'Venta', ayuda: 'Se vendió algo', icon: <PointOfSaleOutlined />, origen: '¿De qué almacén sale?' },
  consumo: { label: 'Consumo', ayuda: 'Se usó en un trabajo', icon: <BuildOutlined />, origen: '¿De qué almacén sale?' },
  perdida: { label: 'Pérdida', ayuda: 'Se rompió o falta', icon: <ReportProblemOutlined />, origen: '¿De qué almacén falta?' },
  transferencia: { label: 'Transferencia', ayuda: 'Pasó a otro almacén', icon: <SwapHoriz />, origen: '¿De qué almacén sale?', destino: '¿A qué almacén va?' },
  ajuste: { label: 'Ajuste', ayuda: 'Conté y no coincide', icon: <FactCheckOutlined />, origen: '¿En qué almacén contaste?' },
}

const etiqueta = (articulo: Articulo) => `${articulo.sku} - ${articulo.nombre}`

type Linea = { key: number; articuloId?: number; cantidad: number }

export default function Movimientos() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [tipoSeleccionado, setTipoSeleccionado] = useState('entrada')
  const [lineas, setLineas] = useState<Linea[]>([{ key: 1, cantidad: 1 }])
  const [lineasInvalidas, setLineasInvalidas] = useState<number[]>([])
  const [siguienteLinea, setSiguienteLinea] = useState(2)
  const movimientos = useQuery({ queryKey: ['movimientos'], queryFn: () => api<Movimiento[]>('/api/v1/movimientos') })
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })
  const articulos = useQuery({ queryKey: ['articulos'], queryFn: () => api<Articulo[]>('/api/v1/articulos') })

  const recientes = movimientos.data?.toSorted((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha) || b.id - a.id)
  const nombreAlmacen = (id?: number) =>
    id == null ? '-' : almacenes.data?.find((almacen) => almacen.id === id)?.nombre ?? id

  const create = useMutation({
    mutationFn: (body: object) => api<Movimiento>('/api/v1/movimientos', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['movimientos'] })
      queryClient.invalidateQueries({ queryKey: ['stock'] })
      setOpen(false)
      toast(`Listo, quedó registrado. ${data.advertencia ?? ''}`, data.advertencia ? 'warning' : 'success')
    },
  })

  function openForm() {
    setTipoSeleccionado('entrada')
    setLineas([{ key: siguienteLinea, cantidad: 1 }])
    setSiguienteLinea((actual) => actual + 1)
    setLineasInvalidas([])
    setOpen(true)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const invalidas = lineas.filter((linea) => !linea.articuloId || !Number.isInteger(linea.cantidad) || linea.cantidad <= 0).map((linea) => linea.key)
    setLineasInvalidas(invalidas)
    if (invalidas.length > 0) return
    const tipo = tipoSeleccionado
    const origen = form.get('origen') ? Number(form.get('origen')) : undefined
    const destino = form.get('destino') ? Number(form.get('destino')) : undefined
    const canal = tipo === 'venta' ? String(form.get('canal') || 'mostrador') : undefined
    const nroOrden = tipo === 'venta' ? String(form.get('nroOrden') || '') || undefined : undefined
    create.mutate({
      tipo,
      almacenOrigenId: origen,
      almacenDestinoId: destino,
      canal,
      nroOrden,
      descripcion: form.get('descripcion') || undefined,
      lineas: lineas.map(({ articuloId, cantidad }) => ({ articuloId, cantidad })),
    })
  }

  return (
    <>
      <PageHeader action={<Button variant="contained" onClick={openForm}>Registrar movimiento</Button>} />

      <FormDialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <Box component="form" onSubmit={submit}>
          <DialogTitle>Registrar movimiento</DialogTitle>
          <DialogContent>
            <Typography id="que-paso" sx={{ fontWeight: 600, mb: 1 }}>1. ¿Qué pasó?</Typography>
            <Box role="group" aria-labelledby="que-paso" sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)' }, mb: 3 }}>
              {Object.entries(tipos).map(([tipo, { label, ayuda, icon }]) => (
                <ToggleButton
                  key={tipo}
                  value={tipo}
                  color="primary"
                  selected={tipo === tipoSeleccionado}
                  onChange={() => setTipoSeleccionado(tipo)}
                  sx={{ justifyContent: 'flex-start', textAlign: 'left', gap: 1.5, p: 1.5, flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' } }}
                >
                  {icon}
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
                    <Typography variant="body2" color="textSecondary">{ayuda}</Typography>
                  </Box>
                </ToggleButton>
              ))}
            </Box>
            <Typography sx={{ fontWeight: 600, mb: 2 }}>2. Completá los datos</Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>Productos</Typography>
            <Box sx={{ display: 'grid', gap: 1.5, mb: 2 }}>
              {lineas.map((linea) => {
                const articulo = articulos.data?.find((item) => item.id === linea.articuloId) ?? null
                const invalida = lineasInvalidas.includes(linea.key)
                return (
                  <Box key={linea.key} sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 130px 40px' }, alignItems: 'start' }}>
                    <Autocomplete
                      options={articulos.data ?? []}
                      value={articulo}
                      getOptionLabel={etiqueta}
                      getOptionKey={(item) => item.id}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      loading={articulos.isLoading}
                      noOptionsText="No se encontraron artículos"
                      autoHighlight
                      onChange={(_, seleccionado) => {
                        setLineas((actual) => actual.map((item) => item.key === linea.key ? { ...item, articuloId: seleccionado?.id } : item))
                        setLineasInvalidas((actual) => actual.filter((key) => key !== linea.key))
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          label="Artículo"
                          required
                          error={invalida && !linea.articuloId}
                          helperText={invalida && !linea.articuloId ? 'Elegí un artículo de la lista.' : undefined}
                        />
                      )}
                    />
                    <TextField
                      label={tipoSeleccionado === 'ajuste' ? 'Contado' : 'Cantidad'}
                      type="number"
                      required
                      value={linea.cantidad}
                      error={invalida && (!Number.isInteger(linea.cantidad) || linea.cantidad <= 0)}
                      slotProps={{ htmlInput: { min: 1 } }}
                      onChange={(event) => {
                        const cantidad = Number(event.target.value)
                        setLineas((actual) => actual.map((item) => item.key === linea.key ? { ...item, cantidad } : item))
                      }}
                    />
                    <IconButton
                      aria-label="Eliminar producto"
                      disabled={lineas.length === 1}
                      onClick={() => setLineas((actual) => actual.filter((item) => item.key !== linea.key))}
                    >
                      <DeleteOutlined />
                    </IconButton>
                  </Box>
                )
              })}
              <Button
                startIcon={<AddOutlined />}
                onClick={() => {
                  setLineas((actual) => [...actual, { key: siguienteLinea, cantidad: 1 }])
                  setSiguienteLinea((actual) => actual + 1)
                }}
                sx={{ justifySelf: 'start' }}
              >
                Agregar producto
              </Button>
            </Box>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
              {tipoSeleccionado === 'venta' && (
                <>
                  <TextField name="canal" label="¿Dónde se vendió?" select defaultValue="mostrador">
                    <MenuItem value="mostrador">Mostrador</MenuItem>
                    <MenuItem value="mercado_libre">Mercado Libre</MenuItem>
                    <MenuItem value="shopify">Shopify</MenuItem>
                  </TextField>
                  <TextField name="nroOrden" label="N.º de orden (opcional)" />
                </>
              )}
              {(['origen', 'destino'] as const).map((campo) => tipos[tipoSeleccionado][campo] && (
                <TextField key={campo} name={campo} label={tipos[tipoSeleccionado][campo]} select required defaultValue="">
                  {almacenes.data?.map((almacen) => <MenuItem key={almacen.id} value={almacen.id}>{almacen.nombre}</MenuItem>)}
                </TextField>
              ))}
              <TextField name="descripcion" label="Nota (opcional)" />
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" loading={create.isPending}>
              Registrar {tipos[tipoSeleccionado].label.toLowerCase()}
            </Button>
          </DialogActions>
        </Box>
      </FormDialog>

      {movimientos.isError && <Alert severity="error" sx={{ mb: 2 }}>No se pudieron cargar los movimientos.</Alert>}
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Fecha</TableCell>
              <TableCell>Qué pasó</TableCell>
              <TableCell>Sale de</TableCell>
              <TableCell>Entra a</TableCell>
              <TableCell>Nota</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {movimientos.isLoading || almacenes.isLoading ? <TableSkeleton columns={5} height={24} /> : recientes?.map((movimiento) => (
              <TableRow key={movimiento.id}>
                <TableCell data-label="Fecha">{new Date(movimiento.fecha).toLocaleString('es-UY', { dateStyle: 'short', timeStyle: 'short' })}</TableCell>
                <TableCell data-label="Qué pasó"><Chip size="small" label={tipos[movimiento.tipo]?.label ?? movimiento.tipo} /></TableCell>
                <TableCell data-label="Sale de">{nombreAlmacen(movimiento.almacenOrigenId)}</TableCell>
                <TableCell data-label="Entra a">{nombreAlmacen(movimiento.almacenDestinoId)}</TableCell>
                <TableCell data-label="Nota">{movimiento.descripcion ?? '-'}</TableCell>
              </TableRow>
            ))}
            {movimientos.data?.length === 0 && (
              <TableRow><TableCell colSpan={5} align="center">Todavía no hay movimientos.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
    </>
  )
}
