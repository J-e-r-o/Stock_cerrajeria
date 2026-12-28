import {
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
import { useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import Buscador from '../Buscador'
import FormDialog from '../FormDialog'
import { pesos, TIPOS } from '../format'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'
import { toast } from '../toast'
import { useAgregar, useRegreso } from '../useAgregar'

type Movimiento = {
  id: number
  fecha: string
  tipo: string
  almacenOrigenId?: number
  almacenDestinoId?: number
  descripcion?: string
  lineas: { articuloId: number; cantidad: number }[]
  advertencia?: string
}

type Almacen = { id: number; codigo: string; nombre: string }
type Articulo = {
  id: number; sku: string; nombre: string; estado: string
  precioVentaEfectivo?: number; precioVentaTarjeta?: number
}
type Stock = { articuloId: number; almacenId: number; cantidad: number }

// Each type asks only for the warehouses the API accepts for it
type Tipo = { label: string; ayuda: string; icon: ReactNode; origen?: string; destino?: string }
const tipos: Record<string, Tipo> = {
  entrada: { label: TIPOS.entrada, ayuda: 'Llegó mercadería', icon: <LocalShippingOutlined />, destino: '¿A qué almacén entra?' },
  venta: { label: TIPOS.venta, ayuda: 'Se vendió algo', icon: <PointOfSaleOutlined />, origen: '¿De qué almacén sale?' },
  consumo: { label: TIPOS.consumo, ayuda: 'Se usó en un trabajo', icon: <BuildOutlined />, origen: '¿De qué almacén sale?' },
  perdida: { label: TIPOS.perdida, ayuda: 'Se rompió o falta', icon: <ReportProblemOutlined />, origen: '¿De qué almacén falta?' },
  transferencia: { label: TIPOS.transferencia, ayuda: 'Pasó a otro almacén', icon: <SwapHoriz />, origen: '¿De qué almacén sale?', destino: '¿A qué almacén va?' },
  ajuste: { label: TIPOS.ajuste, ayuda: 'Conté y no coincide', icon: <FactCheckOutlined />, origen: '¿En qué almacén contaste?' },
}

type Linea = { key: number; articuloId?: number; cantidad: string; precio: string }

const campoArticulo = ({ key }: Linea) => `articulo-${key}`

type Borrador = {
  tipo: string; almacen: { origen: string; destino: string }; pago: string; lineas: Linea[]; siguienteLinea: number
  textos: Record<string, string>
}

// Warehouse of the last movement registered on this device
const ALMACEN_KEY = 'almacen'

export default function Movimientos() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { state } = useLocation()
  const form = useRef<HTMLFormElement>(null)
  const { borrador: recibido, creado } = useRegreso<Borrador>()
  // Back from adding something that was missing: the form opens as it was, with the new one chosen
  const [borrador, setBorrador] = useState(recibido)
  const [open, setOpen] = useState(!!borrador)
  // Nothing chosen at first: a wrong type changes the stock the other way, and cannot be undone
  const [tipoSeleccionado, setTipoSeleccionado] = useState(borrador?.tipo ?? '')
  const [porTeclado, setPorTeclado] = useState(false)
  const [almacen, setAlmacen] = useState({
    origen: '', destino: '', ...borrador?.almacen,
    ...((creado?.campo === 'origen' || creado?.campo === 'destino') && { [creado.campo]: String(creado.id) }),
  })
  const [pago, setPago] = useState(borrador?.pago ?? 'efectivo')
  const [lineas, setLineas] = useState<Linea[]>(() => (borrador?.lineas ?? []).map((linea) =>
    creado?.campo === campoArticulo(linea) ? { ...linea, articuloId: creado.id } : linea))
  const [lineasInvalidas, setLineasInvalidas] = useState<number[]>([])
  const [siguienteLinea, setSiguienteLinea] = useState(borrador?.siguienteLinea ?? 1)
  const agregar = useAgregar((): Borrador => ({
    tipo: tipoSeleccionado, almacen, pago, lineas, siguienteLinea,
    textos: Object.fromEntries(new FormData(form.current!)) as Record<string, string>,
  }))
  const movimientos = useQuery({ queryKey: ['movimientos'], queryFn: () => api<Movimiento[]>('/api/v1/movimientos') })
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })
  const articulos = useQuery({ queryKey: ['articulos'], queryFn: () => api<Articulo[]>('/api/v1/articulos') })

  const stock = useQuery({ queryKey: ['stock'], queryFn: () => api<Stock[]>('/api/v1/stock') })
  const inactivos = articulos.data?.filter(({ estado }) => estado === 'inactivo').map(({ id }) => id)
  const opciones = articulos.data?.map(({ id, sku, nombre }) => ({ id, sku, nombre: inactivos?.includes(id) ? `${nombre} (inactivo)` : nombre }))
  const tipoActual: Tipo | undefined = tipos[tipoSeleccionado]
  // An ajuste can find that nothing is left
  const minimo = tipoSeleccionado === 'ajuste' ? 0 : 1
  const cantidadValida = ({ cantidad }: Linea) => cantidad !== '' && Number.isInteger(Number(cantidad)) && Number(cantidad) >= minimo

  const recientes = movimientos.data?.toSorted((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha) || b.id - a.id)
  const nombreAlmacen = (id?: number) =>
    id == null ? '-' : almacenes.data?.find((almacen) => almacen.id === id)?.nombre ?? id
  const nombreArticulo = (id: number) => articulos.data?.find((articulo) => articulo.id === id)?.nombre ?? `Artículo ${id}`

  const precioVenta = (articulo?: Articulo | null) =>
    (pago === 'tarjeta' ? articulo?.precioVentaTarjeta : articulo?.precioVentaEfectivo) ?? undefined

  /** What is left of the article in the chosen warehouse, and its price in a sale */
  function datosArticulo(articulo: Articulo, cantidad: string) {
    const almacenId = Number(tipoActual?.origen ? almacen.origen : almacen.destino)
    const quedan = stock.data?.find((item) => item.articuloId === articulo.id && item.almacenId === almacenId)?.cantidad ?? 0
    const precio = precioVenta(articulo)
    return {
      falta: !!stock.data && !!almacenId && !!tipoActual?.origen && tipoSeleccionado !== 'ajuste' && Number(cantidad) > quedan,
      texto: [
        stock.data && almacenId ? `Quedan ${quedan} en ${nombreAlmacen(almacenId)}` : '',
        tipoSeleccionado !== 'venta' ? '' : precio === undefined ? 'Sin precio de venta cargado' : `${pesos(precio)} cada uno`,
      ].filter(Boolean).join(' · '),
    }
  }

  const create = useMutation({
    mutationFn: (body: { almacenOrigenId?: number; almacenDestinoId?: number; [campo: string]: unknown }) => api<Movimiento>('/api/v1/movimientos', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
    onSuccess: (data, { almacenOrigenId, almacenDestinoId }) => {
      localStorage.setItem(ALMACEN_KEY, String(almacenOrigenId ?? almacenDestinoId))
      queryClient.invalidateQueries({ queryKey: ['movimientos'] })
      queryClient.invalidateQueries({ queryKey: ['stock'] })
      // An entrada with a price changes the prices of the article
      queryClient.invalidateQueries({ queryKey: ['articulos'] })
      cerrar()
      toast(`Listo, quedó registrado. ${data.advertencia ?? ''}`, data.advertencia ? 'warning' : 'success')
    },
  })

  function cerrar() {
    setOpen(false)
    // Without the draft, or reloading the page would open again a movement that is already registered
    if (state) navigate('/movimientos', { replace: true, state: null })
  }

  function openForm() {
    setBorrador(undefined)
    const ultimo = almacenes.data?.find(({ id }) => String(id) === localStorage.getItem(ALMACEN_KEY))
    const inicial = ultimo ? String(ultimo.id) : ''
    setTipoSeleccionado('')
    setAlmacen({ origen: inicial, destino: inicial })
    setPago('efectivo')
    setLineas([{ key: siguienteLinea, cantidad: '1', precio: '' }])
    setSiguienteLinea((actual) => actual + 1)
    setLineasInvalidas([])
    setOpen(true)
  }

  function elegirTipo(tipo: string, conTeclado: boolean) {
    setTipoSeleccionado(tipo)
    setPorTeclado(conTeclado)
    if (tipo === 'transferencia') setAlmacen((actual) => actual.destino === actual.origen ? { ...actual, destino: '' } : actual)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const invalidas = lineas.filter((linea) => !linea.articuloId || !cantidadValida(linea)).map((linea) => linea.key)
    setLineasInvalidas(invalidas)
    if (invalidas.length > 0) return
    const tipo = tipoSeleccionado
    const { origen, destino } = tipos[tipo]
    const canal = tipo === 'venta' ? String(form.get('canal') || 'mostrador') : undefined
    const nroOrden = tipo === 'venta' ? String(form.get('nroOrden') || '') || undefined : undefined
    create.mutate({
      tipo,
      almacenOrigenId: origen ? Number(almacen.origen) : undefined,
      almacenDestinoId: destino ? Number(almacen.destino) : undefined,
      canal,
      nroOrden,
      descripcion: form.get('descripcion') || undefined,
      lineas: lineas.map(({ articuloId, cantidad, precio }) => ({
        articuloId,
        cantidad: Number(cantidad),
        precioUnitario: tipo === 'venta' ? precioVenta(articulos.data?.find(({ id }) => id === articuloId))
          : tipo === 'entrada' && precio !== '' ? Number(precio) : undefined,
      })),
    })
  }

  return (
    <>
      <PageHeader action={<Button variant="contained" onClick={openForm}>Registrar movimiento</Button>} />

      <FormDialog open={open} filled={!!borrador} onClose={cerrar} fullWidth maxWidth="md">
        <Box component="form" ref={form} onSubmit={submit}>
          <DialogTitle>Registrar movimiento</DialogTitle>
          <DialogContent>
            <Typography id="que-paso" sx={{ fontWeight: 600, mb: 1 }}>1. ¿Qué pasó?</Typography>
            <Box role="group" aria-labelledby="que-paso" sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)' }, mb: 3 }}>
              {Object.entries(tipos).map(([tipo, { label, ayuda, icon }], indice) => (
                <ToggleButton
                  key={tipo}
                  value={tipo}
                  color="primary"
                  selected={tipo === tipoSeleccionado}
                  autoFocus={indice === 0}
                  // detail is 0 when the click comes from the keyboard
                  onChange={(event) => elegirTipo(tipo, (event as MouseEvent<HTMLElement>).detail === 0)}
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
            {tipoActual && (
              <>
                <Typography sx={{ fontWeight: 600, mb: 2 }}>2. Completá los datos</Typography>
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 2 }}>
                  {(['origen', 'destino'] as const).map((campo) => tipoActual[campo] && (
                    <Buscador key={campo} label={tipoActual[campo]} required options={almacenes.data}
                      value={almacen[campo] ? [Number(almacen[campo])] : []}
                      onChange={([id]) => setAlmacen((actual) => ({ ...actual, [campo]: id ? String(id) : '' }))}
                      agregar={agregar('almacen', campo)} />
                  ))}
                  {tipoSeleccionado === 'venta' && (
                    <TextField label="¿Cómo pagó?" select value={pago} onChange={(event) => setPago(event.target.value)}>
                      <MenuItem value="efectivo">Efectivo</MenuItem>
                      <MenuItem value="tarjeta">Tarjeta</MenuItem>
                    </TextField>
                  )}
                </Box>
                <Typography variant="body2" sx={{ mb: 1 }}>Productos</Typography>
                <Box sx={{ display: 'grid', gap: 1.5, mb: 2 }}>
                  {lineas.map((linea) => {
                    const articulo = articulos.data?.find((item) => item.id === linea.articuloId) ?? null
                    const invalida = lineasInvalidas.includes(linea.key)
                    const datos = articulo && datosArticulo(articulo, linea.cantidad)
                    const cambiar = (cambios: Partial<Linea>) =>
                      setLineas((actual) => actual.map((item) => item.key === linea.key ? { ...item, ...cambios } : item))
                    return (
                      <Box
                        key={linea.key}
                        sx={{
                          display: 'grid', gap: 1, alignItems: 'start',
                          gridTemplateColumns: tipoSeleccionado === 'entrada'
                            ? { xs: '1fr 1fr 40px', sm: 'minmax(0, 1fr) 110px 150px 40px' }
                            : { xs: '1fr 40px', sm: 'minmax(0, 1fr) 130px 40px' },
                        }}
                      >
                        <Buscador
                          label="Artículo"
                          required
                          sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
                          options={opciones}
                          deshabilitadas={inactivos}
                          value={linea.articuloId ? [linea.articuloId] : []}
                          onChange={([articuloId]) => {
                            cambiar({ articuloId })
                            setLineasInvalidas((actual) => actual.filter((key) => key !== linea.key))
                          }}
                          agregar={agregar('articulo', campoArticulo(linea))}
                          // Only with the keyboard: on a phone it would open the on-screen one over the form
                          autoFocus={porTeclado}
                          error={(invalida && !linea.articuloId) || datos?.falta}
                          helperText={invalida && !linea.articuloId ? 'Elegí un artículo de la lista.' : datos?.texto || ' '}
                        />
                        <TextField
                          label={tipoSeleccionado === 'ajuste' ? 'Contado' : 'Cantidad'}
                          type="number"
                          required
                          value={linea.cantidad}
                          error={invalida && !cantidadValida(linea)}
                          slotProps={{ htmlInput: { min: minimo } }}
                          onChange={(event) => cambiar({ cantidad: event.target.value })}
                        />
                        {tipoSeleccionado === 'entrada' && (
                          <TextField
                            label="Costo c/u"
                            type="number"
                            value={linea.precio}
                            slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
                            onChange={(event) => cambiar({ precio: event.target.value })}
                          />
                        )}
                        <IconButton
                          aria-label="Quitar producto"
                          disabled={lineas.length === 1}
                          onClick={() => setLineas((actual) => actual.filter((item) => item.key !== linea.key))}
                          sx={{ mt: 1 }}
                        >
                          <DeleteOutlined />
                        </IconButton>
                      </Box>
                    )
                  })}
                  {tipoSeleccionado === 'entrada' && (
                    <Typography variant="body2" color="textSecondary">
                      El costo actualiza el precio de compra y los de venta, salvo los que pusiste a mano.
                    </Typography>
                  )}
                  <Button
                    startIcon={<AddOutlined />}
                    onClick={() => {
                      setLineas((actual) => [...actual, { key: siguienteLinea, cantidad: '1', precio: '' }])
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
                      <TextField name="canal" label="¿Dónde se vendió?" select defaultValue={borrador?.textos.canal ?? 'mostrador'}>
                        <MenuItem value="mostrador">Mostrador</MenuItem>
                        <MenuItem value="mercado_libre">Mercado Libre</MenuItem>
                        <MenuItem value="shopify">Shopify</MenuItem>
                      </TextField>
                      <TextField name="nroOrden" label="N.º de orden (opcional)" defaultValue={borrador?.textos.nroOrden} />
                    </>
                  )}
                  <TextField name="descripcion" label="Nota (opcional)" defaultValue={borrador?.textos.descripcion} />
                </Box>
              </>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={cerrar}>Cancelar</Button>
            <Button type="submit" variant="contained" loading={create.isPending} disabled={!tipoActual}>
              Registrar {tipoActual?.label.toLowerCase()}
            </Button>
          </DialogActions>
        </Box>
      </FormDialog>

      <LoadError queries={[movimientos, almacenes, articulos]}>No se pudieron cargar los movimientos.</LoadError>
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Fecha</TableCell>
              <TableCell>Qué pasó</TableCell>
              <TableCell>Productos</TableCell>
              <TableCell>Almacén</TableCell>
              <TableCell>Nota</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {movimientos.isLoading || almacenes.isLoading || articulos.isLoading ? <TableSkeleton columns={5} height={24} /> : recientes?.map((movimiento) => (
              <TableRow key={movimiento.id}>
                <TableCell data-label="Fecha">{new Date(movimiento.fecha).toLocaleString('es-UY', { dateStyle: 'short', timeStyle: 'short' })}</TableCell>
                <TableCell data-label="Qué pasó"><Chip size="small" label={tipos[movimiento.tipo]?.label ?? movimiento.tipo} /></TableCell>
                <TableCell data-label="Productos">
                  <Box>
                    {movimiento.lineas.map(({ articuloId, cantidad }) => (
                      <div key={articuloId}>
                        {movimiento.tipo === 'ajuste' ? `${nombreArticulo(articuloId)}: se contaron ${cantidad}` : `${cantidad} × ${nombreArticulo(articuloId)}`}
                      </div>
                    ))}
                  </Box>
                </TableCell>
                <TableCell data-label="Almacén">
                  {movimiento.almacenOrigenId != null && movimiento.almacenDestinoId != null
                    ? `${nombreAlmacen(movimiento.almacenOrigenId)} → ${nombreAlmacen(movimiento.almacenDestinoId)}`
                    : nombreAlmacen(movimiento.almacenOrigenId ?? movimiento.almacenDestinoId)}
                </TableCell>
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
