import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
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
import FilterListOutlined from '@mui/icons-material/FilterListOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined'
import PointOfSaleOutlined from '@mui/icons-material/PointOfSaleOutlined'
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined'
import SwapHoriz from '@mui/icons-material/SwapHoriz'
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined'
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api } from '../api'
import { enPesos, usePreciosConfig } from '../articulos'
import Buscador from '../Buscador'
import CampoNumero from '../CampoNumero'
import CargarMas from '../CargarMas'
import { parametros, SIN_FILTRO, type Filtro } from '../filtroMovimientos'
import CampoTexto from '../CampoTexto'
import FormDialog from '../FormDialog'
import { CANALES, cuenta, dolares, fecha as dia, fechaHora, PAGOS, pesos, TIPOS } from '../format'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'
import { toast } from '../toast'
import { useAgregar, useRegreso } from '../useAgregar'
import { Dato, Lista } from './ArticuloResumen'
import FiltroMovimientos from './FiltroMovimientos'
import type { Cierre } from './InventarioFisico'

export type Movimiento = {
  id: number
  fecha: string
  tipo: string
  almacenOrigenId?: number
  almacenDestinoId?: number
  clienteId?: number
  canal?: string
  formaPago?: string
  nroOrden?: string
  cotizacionDolar?: number
  descripcion?: string
  usuarioNombre?: string
  usuarioEmail?: string
  lineas: { articuloId: number; proveedorId?: number; cantidad: number; precioUnitario?: number; precioDolares?: number }[]
  advertencia?: string
}

type Almacen = { id: number; nombre: string }
type Opcion = { id: number; nombre: string }
type Articulo = {
  id: number; sku: string; nombre: string; estado: string
  precioVentaEfectivo?: number; precioVentaTarjeta?: number; moneda: string
}
type Stock = { articuloId: number; almacenId: number; cantidad: number }

// Each type asks only for the warehouses the API accepts for it
type Tipo = { label: string; ayuda: string; icon: ReactNode; origen?: string; destino?: string }
const tipos: Record<string, Tipo> = {
  entrada: { label: TIPOS.entrada, ayuda: 'Ingreso de mercadería', icon: <LocalShippingOutlined />, destino: 'Almacén de destino' },
  venta: { label: TIPOS.venta, ayuda: 'Venta a un cliente', icon: <PointOfSaleOutlined />, origen: 'Almacén de origen' },
  consumo: { label: TIPOS.consumo, ayuda: 'Uso en un trabajo', icon: <BuildOutlined />, origen: 'Almacén de origen' },
  perdida: { label: TIPOS.perdida, ayuda: 'Rotura o faltante', icon: <ReportProblemOutlined />, origen: 'Almacén de origen' },
  transferencia: { label: TIPOS.transferencia, ayuda: 'Traslado entre almacenes', icon: <SwapHoriz />, origen: 'Almacén de origen', destino: 'Almacén de destino' },
  ajuste: { label: TIPOS.ajuste, ayuda: 'Corrección por conteo', icon: <FactCheckOutlined />, origen: 'Almacén del conteo' },
}

const nombreDe = (opciones: Opcion[] | undefined, id: number) => opciones?.find((opcion) => opcion.id === id)?.nombre

type Linea = { key: number; articuloId?: number; proveedorId?: number; cantidad: string; precio: string }

const campoArticulo = ({ key }: Linea) => `articulo-${key}`

type Borrador = {
  tipo: string; almacen: { origen: string; destino: string }; pago: string; lineas: Linea[]; siguienteLinea: number
  cliente?: number; moneda: string; cotizacion: string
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
  // Apart from being open: it keeps what it shows while it fades out
  const [elegido, setElegido] = useState<Movimiento>()
  const [resumenAbierto, setResumenAbierto] = useState(false)
  // Nothing chosen at first: a wrong type changes the stock the other way, and cannot be undone
  const [tipoSeleccionado, setTipoSeleccionado] = useState(borrador?.tipo ?? '')
  const [porTeclado, setPorTeclado] = useState(false)
  const [almacen, setAlmacen] = useState({
    origen: '', destino: '', ...borrador?.almacen,
    ...((creado?.campo === 'origen' || creado?.campo === 'destino') && { [creado.campo]: String(creado.id) }),
  })
  const [pago, setPago] = useState(borrador?.pago ?? 'efectivo')
  const [cliente, setCliente] = useState(creado?.campo === 'cliente' ? creado.id : borrador?.cliente)
  const [moneda, setMoneda] = useState(borrador?.moneda ?? 'pesos')
  const [cotizacion, setCotizacion] = useState(borrador?.cotizacion ?? '')
  const [lineas, setLineas] = useState<Linea[]>(() => (borrador?.lineas ?? []).map((linea) =>
    creado?.campo === campoArticulo(linea) ? { ...linea, articuloId: creado.id } : linea))
  const [lineasInvalidas, setLineasInvalidas] = useState<number[]>([])
  const [siguienteLinea, setSiguienteLinea] = useState(borrador?.siguienteLinea ?? 1)
  const agregar = useAgregar((): Borrador => ({
    tipo: tipoSeleccionado, almacen, pago, lineas, siguienteLinea, cliente, moneda, cotizacion,
    textos: Object.fromEntries(new FormData(form.current!)) as Record<string, string>,
  }))
  const cierres = useQuery({ queryKey: ['stock-mensual'], queryFn: () => api<Cierre[]>('/api/v1/stock-mensual/cierres') })
  const [todos, setTodos] = useState(false)
  const [filtro, setFiltro] = useState(SIN_FILTRO)
  const [filtrar, setFiltrar] = useState(false)
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })
  const articulos = useQuery({ queryKey: ['articulos'], queryFn: () => api<Articulo[]>('/api/v1/articulos') })

  const clientes = useQuery({ queryKey: ['clientes'], queryFn: () => api<Opcion[]>('/api/v1/clientes') })
  const proveedores = useQuery({ queryKey: ['proveedores'], queryFn: () => api<Opcion[]>('/api/v1/proveedores') })
  const stock = useQuery({ queryKey: ['stock'], queryFn: () => api<Stock[]>('/api/v1/stock') })
  const config = usePreciosConfig()
  const archivados = articulos.data?.filter(({ estado }) => estado === 'inactivo').map(({ id }) => id) ?? []
  const tipoActual: Tipo | undefined = tipos[tipoSeleccionado]
  // An ajuste can find that nothing is left
  const enDolares = tipoSeleccionado === 'entrada' && moneda === 'dolares'
  const minimo = tipoSeleccionado === 'ajuste' ? 0 : 1
  const cantidadValida = ({ cantidad }: Linea) => cantidad !== '' && Number.isInteger(Number(cantidad)) && Number(cantidad) >= minimo

  const ultimoCierre = cierres.data?.[0]
  // Of the ones from before the time was saved only the month is known: better to show too much than to hide some
  const inicio = ultimoCierre && new Date(ultimoCierre.cerrado ?? `${ultimoCierre.periodo}T00:00`)
  // With nothing chosen, the ones after the last closing. A filter looks in all of them
  const params = parametros(filtro)
  const filtrado = params.size > 0
  const soloRecientes = !todos && !filtrado && !!inicio
  if (soloRecientes) params.set('desde', inicio.toISOString())
  const busqueda = params.toString()
  const movimientos = useInfiniteQuery({
    queryKey: ['movimientos', busqueda],
    queryFn: ({ pageParam }) => api<{ movimientos: Movimiento[]; total: number }>(`/api/v1/movimientos?${new URLSearchParams([...params, ['pagina', String(pageParam)]])}`),
    initialPageParam: 0,
    getNextPageParam: ({ total }, paginas) => paginas.flatMap((pagina) => pagina.movimientos).length < total ? paginas.length : undefined,
    // The list stays while the next search loads
    placeholderData: keepPreviousData,
    enabled: !cierres.isLoading,
  })
  const autores = useQuery({ queryKey: ['movimientos', 'usuarios'], queryFn: () => api<{ usuario: string; nombre: string }[]>('/api/v1/movimientos/usuarios'), enabled: filtrar })

  function aplicar(nuevo: Filtro) {
    setTodos(false)
    setFiltro(nuevo)
    setFiltrar(false)
  }
  const cargando = movimientos.isPending && !movimientos.isError || almacenes.isLoading || articulos.isLoading || cierres.isLoading

  const lista = movimientos.data?.pages.flatMap((pagina) => pagina.movimientos)
  const total = movimientos.data?.pages.at(-1)?.total
  const nombreAlmacen = (id?: number) =>
    id == null ? '-' : almacenes.data?.find((almacen) => almacen.id === id)?.nombre ?? id
  const nombreArticulo = (id: number) => articulos.data?.find((articulo) => articulo.id === id)?.nombre ?? `Artículo ${id}`
  const usuarios = new Map(autores.data?.map(({ usuario, nombre }) => [usuario, nombre]))

  const chip = (label: string, valor: string | undefined, quitar: Partial<Filtro>) => valor ? [{ label: `${label}: ${valor}`, quitar }] : []
  const chips = [
    ...chip('Desde', filtro.desde && `${dia(filtro.desde)} ${filtro.horaDesde}`.trim(), { desde: '', horaDesde: '' }),
    ...chip('Hasta', filtro.hasta && `${dia(filtro.hasta)} ${filtro.horaHasta}`.trim(), { hasta: '', horaHasta: '' }),
    ...chip('Tipo', TIPOS[filtro.tipo], { tipo: '' }),
    ...filtro.articulos.flatMap((id) => chip('Producto', nombreArticulo(id), { articulos: filtro.articulos.filter((otro) => otro !== id) })),
    ...filtro.almacen.flatMap((id) => chip('Almacén', String(nombreAlmacen(id)), { almacen: [] })),
    ...filtro.cliente.flatMap((id) => chip('Cliente', nombreDe(clientes.data, id), { cliente: [] })),
    ...filtro.proveedor.flatMap((id) => chip('Proveedor', nombreDe(proveedores.data, id), { proveedor: [] })),
    ...chip('Forma de pago', PAGOS[filtro.formaPago], { formaPago: '' }),
    ...chip('Canal', CANALES[filtro.canal], { canal: '' }),
    ...chip('Usuario', filtro.usuario && (usuarios.get(filtro.usuario) ?? filtro.usuario), { usuario: '' }),
  ]

  const precioVenta = (articulo?: Articulo | null) =>
    (pago === 'tarjeta' ? articulo?.precioVentaTarjeta : articulo?.precioVentaEfectivo) ?? undefined
  /** Movements are always in pesos */
  const precioEnPesos = (articulo?: Articulo) => {
    const precio = precioVenta(articulo)
    return articulo && precio !== undefined ? enPesos(precio, articulo.moneda, config.data?.cotizacionDolar) : undefined
  }

  // Only what is there can go out. An ajuste can find something that the stock does not have
  const sale = !!tipoActual?.origen && tipoSeleccionado !== 'ajuste' && !!stock.data
  const existencias = new Map(stock.data?.map(({ articuloId, almacenId, cantidad }) => [`${articuloId}:${almacenId}`, cantidad]))
  const hay = (articuloId: number, almacenId: number) => existencias.get(`${articuloId}:${almacenId}`) ?? 0
  /** Warehouses that have some of all these lines */
  const almacenesCon = (algunas: Linea[]) => almacenes.data?.map(({ id }) => id)
    .filter((id) => algunas.every(({ articuloId }) => !articuloId || hay(articuloId, id) > 0)) ?? []

  function almacenesSinStock() {
    if (!sale) return undefined
    const con = almacenesCon(lineas)
    return { ids: almacenes.data?.map(({ id }) => id).filter((id) => !con.includes(id)) ?? [], texto: 'Ningún almacén tiene stock de todos los productos elegidos' }
  }

  function articulosOcultos(linea: Linea) {
    if (!sale) return { ids: archivados, texto: 'Ese artículo está archivado' }
    const posibles = almacen.origen ? [Number(almacen.origen)] : almacenesCon(lineas.filter(({ key }) => key !== linea.key))
    return {
      ids: articulos.data?.map(({ id }) => id).filter((id) => archivados.includes(id) || !posibles.some((almacenId) => hay(id, almacenId) > 0)) ?? [],
      texto: almacen.origen ? `No hay stock en ${nombreAlmacen(Number(almacen.origen))}` : 'No hay stock',
    }
  }

  /** What is left of the article in the chosen warehouse, how many can go out, and what they cost in a sale */
  function datosArticulo(articulo: Articulo, cantidad: number) {
    const almacenId = Number(tipoActual?.origen ? almacen.origen : almacen.destino)
    // Without a warehouse yet, the one that has the most
    const quedan = almacenId ? hay(articulo.id, almacenId) : Math.max(0, ...almacenes.data?.map(({ id }) => hay(articulo.id, id)) ?? [])
    const precio = precioVenta(articulo)
    const enPesos = precioEnPesos(articulo)
    return {
      maximo: sale ? quedan : undefined,
      stock: stock.data && almacenId ? `Quedan ${quedan} en ${nombreAlmacen(almacenId)}` : sale ? `Hasta ${quedan} en un mismo almacén` : '',
      total: tipoSeleccionado !== 'venta' ? undefined : precio === undefined ? 'Sin precio de venta cargado'
        : cuenta(precio, cantidad, articulo.moneda)
          // The sale is saved in pesos
          + (articulo.moneda === 'dolares' && enPesos !== undefined ? ` (${pesos(enPesos * cantidad)})` : ''),
    }
  }

  // Of a sale with several products. In pesos, as it is saved: they can be in different currencies
  const vendidos = tipoSeleccionado !== 'venta' ? [] : lineas.flatMap(({ articuloId, cantidad }) => {
    const articulo = articulos.data?.find(({ id }) => id === articuloId)
    return articulo ? [{ precio: precioEnPesos(articulo), cantidad: Number(cantidad) }] : []
  })
  const totalGeneral = vendidos.reduce((suma, { precio = 0, cantidad }) => suma + precio * cantidad, 0)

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
      toast(`Movimiento registrado. ${data.advertencia ?? ''}`, data.advertencia ? 'warning' : 'success')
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
    setCliente(undefined)
    setMoneda('pesos')
    setCotizacion(String(config.data?.cotizacionDolar ?? ''))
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
      clienteId: tipo === 'venta' ? cliente : undefined,
      cotizacionDolar: enDolares ? Number(cotizacion) : undefined,
      canal,
      formaPago: tipo === 'venta' ? pago : undefined,
      nroOrden,
      descripcion: form.get('descripcion') || undefined,
      lineas: lineas.map(({ articuloId, proveedorId, cantidad, precio }) => ({
        articuloId,
        proveedorId: tipo === 'entrada' ? proveedorId : undefined,
        cantidad: Number(cantidad),
        precioUnitario: tipo === 'venta' ? precioEnPesos(articulos.data?.find(({ id }) => id === articuloId))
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
            <Typography id="que-paso" sx={{ fontWeight: 600, mb: 1 }}>1. Tipo de Movimiento</Typography>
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
                <Typography sx={{ fontWeight: 600, mb: 2 }}>2. Complete los datos</Typography>
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, mb: 2 }}>
                  {(['origen', 'destino'] as const).map((campo) => tipoActual[campo] && (
                    <Buscador key={campo} label={tipoActual[campo]} required options={almacenes.data}
                      value={almacen[campo] ? [Number(almacen[campo])] : []}
                      onChange={([id]) => setAlmacen((actual) => ({ ...actual, [campo]: id ? String(id) : '' }))}
                      ocultas={campo === 'origen' ? almacenesSinStock() : undefined}
                      agregar={agregar('almacen', campo)} />
                  ))}
                  {tipoSeleccionado === 'venta' && (
                    <TextField label="Forma de pago" select value={pago} onChange={(event) => setPago(event.target.value)}>
                      {Object.entries(PAGOS).map(([valor, nombre]) => <MenuItem key={valor} value={valor}>{nombre}</MenuItem>)}
                    </TextField>
                  )}
                  {tipoSeleccionado === 'entrada' && (
                    <TextField label="Moneda de pago" select value={moneda} onChange={(event) => setMoneda(event.target.value)}>
                      <MenuItem value="pesos">Pesos</MenuItem>
                      <MenuItem value="dolares">Dólares</MenuItem>
                    </TextField>
                  )}
                  {enDolares && (
                    <CampoNumero label="Cotización del dólar" required value={cotizacion} onChange={setCotizacion}
                      helperText="Cuántos pesos por dólar" decimales={4} min={0.0001} max={999999} />
                  )}
                </Box>
                <Typography variant="body2" sx={{ mb: 1 }}>Productos</Typography>
                <Box sx={{ display: 'grid', gap: 1.5, mb: 2 }}>
                  {lineas.map((linea) => {
                    const articulo = articulos.data?.find((item) => item.id === linea.articuloId) ?? null
                    const invalida = lineasInvalidas.includes(linea.key)
                    const datos = articulo && datosArticulo(articulo, Number(linea.cantidad))
                    const maximo = datos?.maximo
                    // In a sale the total goes first: the stock only shows when it is the limit
                    const enElLimite = maximo !== undefined && Number(linea.cantidad) >= maximo
                    const falta = maximo !== undefined && Number(linea.cantidad) > maximo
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
                          options={articulos.data}
                          ocultas={articulosOcultos(linea)}
                          value={linea.articuloId ? [linea.articuloId] : []}
                          onChange={([articuloId]) => {
                            // Each article has its own suppliers
                            cambiar({ articuloId, proveedorId: undefined })
                            setLineasInvalidas((actual) => actual.filter((key) => key !== linea.key))
                          }}
                          agregar={agregar('articulo', campoArticulo(linea))}
                          // Only with the keyboard: on a phone it would open the on-screen one over the form
                          autoFocus={porTeclado}
                          error={(invalida && !linea.articuloId) || falta}
                          helperText={invalida && !linea.articuloId ? 'Elija un artículo de la lista.' : (!datos?.total || enElLimite) && datos?.stock || ' '}
                        />
                        <CampoNumero
                          label={tipoSeleccionado === 'ajuste' ? 'Contado' : 'Cantidad'}
                          decimales={0}
                          required
                          value={linea.cantidad}
                          error={falta || (invalida && !cantidadValida(linea))}
                          min={minimo}
                          max={maximo}
                          // Never more than what is left. With none left it stays, in red
                          onChange={(cantidad) => cambiar({ cantidad: maximo && Number(cantidad) > maximo ? String(maximo) : cantidad })}
                        />
                        {tipoSeleccionado === 'entrada' && (
                          <CampoNumero
                            label={enDolares ? 'Costo c/u (US$)' : 'Costo c/u'}
                            helperText={enDolares && cotizacion && linea.precio ? pesos(Number(linea.precio) * Number(cotizacion)) : undefined}
                            value={linea.precio}
                            onChange={(precio) => cambiar({ precio })}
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
                        {datos?.total && (
                          <Typography aria-live="polite" sx={{ gridColumn: '1 / -1', mb: 1.5, fontSize: { xs: '1.125rem', sm: '1.375rem' }, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                            {datos.total}
                          </Typography>
                        )}
                        {tipoSeleccionado === 'entrada' && linea.articuloId && (
                          <Proveedor articuloId={linea.articuloId} proveedores={proveedores.data} value={linea.proveedorId}
                            onChange={(proveedorId) => cambiar({ proveedorId })} />
                        )}
                      </Box>
                    )
                  })}
                  {vendidos.length > 1 && (
                    <Box aria-live="polite" sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
                      <Typography sx={{ fontSize: { xs: '1.375rem', sm: '1.625rem' }, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                        Total: {pesos(totalGeneral)}
                      </Typography>
                      {vendidos.some(({ precio }) => precio === undefined) && (
                        <Typography variant="body2" color="textSecondary">Sin contar los productos que no tienen precio.</Typography>
                      )}
                    </Box>
                  )}
                  {tipoSeleccionado === 'entrada' && (
                    <Typography variant="body2" color="textSecondary">
                      El costo actualiza el precio de compra y los de venta, salvo los modificados manualmente.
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
                      <TextField name="canal" label="Canal de venta" select defaultValue={borrador?.textos.canal ?? 'mostrador'}>
                        {Object.entries(CANALES).map(([canal, nombre]) => <MenuItem key={canal} value={canal}>{nombre}</MenuItem>)}
                      </TextField>
                      <Buscador label="Cliente (opcional)" options={clientes.data} value={cliente ? [cliente] : []}
                        onChange={([id]) => setCliente(id)} agregar={agregar('cliente', 'cliente')} />
                      <CampoTexto name="nroOrden" label="N.º de orden (opcional)" defaultValue={borrador?.textos.nroOrden} />
                    </>
                  )}
                  <CampoTexto name="descripcion" label="Nota (opcional)" defaultValue={borrador?.textos.descripcion} />
                </Box>
              </>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={cerrar}>Cancelar</Button>
            <Button type="submit" variant="contained" loading={create.isPending} disabled={!tipoActual || (tipoSeleccionado === 'venta' && !config.data)}>
              Registrar {tipoActual?.label.toLowerCase()}
            </Button>
          </DialogActions>
        </Box>
      </FormDialog>

      <LoadError queries={[movimientos, almacenes, articulos, clientes, proveedores, stock, config, cierres, autores]}>No se pudieron cargar los movimientos.</LoadError>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', minHeight: 44, mb: 1 }}>
        {/* Pressed again, it goes back to the ones after the last closing */}
        <Button size="small" aria-pressed={todos} variant={todos ? 'contained' : 'outlined'} onClick={() => { setTodos(!todos); setFiltro(SIN_FILTRO) }}>Todos</Button>
        <Button size="small" variant="outlined" aria-haspopup="dialog" startIcon={<FilterListOutlined />} onClick={() => setFiltrar(true)}>Filtrar</Button>
        {!cargando && total != null && (
          <Typography variant="body2" color="textSecondary" aria-live="polite">{total === 1 ? '1 movimiento' : `${total} movimientos`}</Typography>
        )}
        {chips.map(({ label, quitar }) => <Chip key={label} label={label} onDelete={() => setFiltro({ ...filtro, ...quitar })} />)}
      </Stack>
      <FiltroMovimientos open={filtrar} inicial={filtro} onClose={() => setFiltrar(false)} onAplicar={aplicar}
        usuarios={usuarios} articulos={articulos.data} almacenes={almacenes.data} clientes={clientes.data} proveedores={proveedores.data} />

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Fecha</TableCell>
              <TableCell>Tipo</TableCell>
              <TableCell>Productos</TableCell>
              <TableCell>Almacén</TableCell>
              <TableCell>Nota</TableCell>
              <TableCell>Usuario</TableCell>
              <TableCell align="right">Acciones</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {cargando ? <TableSkeleton columns={7} height={24} /> : lista?.map((movimiento) => (
              <TableRow key={movimiento.id} sx={{ cursor: 'pointer' }} onClick={() => { setElegido(movimiento); setResumenAbierto(true) }}>
                <TableCell data-label="Fecha">{fechaHora(movimiento.fecha)}</TableCell>
                <TableCell data-label="Tipo">
                  <Chip size="small" label={tipos[movimiento.tipo]?.label ?? movimiento.tipo} />
                  {movimiento.clienteId != null && (
                    <Typography variant="body2" color="textSecondary">{nombreDe(clientes.data, movimiento.clienteId)}</Typography>
                  )}
                </TableCell>
                <TableCell data-label="Productos">
                  <Box>
                    {movimiento.lineas.map(({ articuloId, proveedorId, cantidad, precioDolares }) => (
                      <div key={articuloId}>
                        {movimiento.tipo === 'ajuste' ? `${nombreArticulo(articuloId)}: se contaron ${cantidad}` : `${cantidad} × ${nombreArticulo(articuloId)}`}
                        {(precioDolares != null || proveedorId != null) && (
                          <Typography variant="body2" color="textSecondary">
                            {[precioDolares != null && `${dolares(precioDolares)} c/u`, proveedorId != null && nombreDe(proveedores.data, proveedorId)].filter(Boolean).join(' · ')}
                          </Typography>
                        )}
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
                <TableCell data-label="Usuario" title={movimiento.usuarioEmail}>{movimiento.usuarioNombre ?? '-'}</TableCell>
                <TableCell data-label="" align="right">
                  {/* Its click reaches the row, that opens it */}
                  <Button startIcon={<VisibilityOutlined />} aria-haspopup="dialog" aria-label={`Ver ${TIPOS[movimiento.tipo] ?? movimiento.tipo} n.º ${movimiento.id}`}>Ver</Button>
                </TableCell>
              </TableRow>
            ))}
            {!cargando && lista?.length === 0 && (
              <TableRow><TableCell colSpan={7} align="center">{filtrado ? 'Ningún movimiento coincide con el filtro.' : soloRecientes ? 'No hay movimientos recientes. Use "Todos" para ver los anteriores.' : 'Todavía no hay movimientos.'}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
      {!cargando && movimientos.hasNextPage && (
        <CargarMas onMas={() => { void movimientos.fetchNextPage() }} cargando={movimientos.isFetching} fallo={movimientos.isError} />
      )}

      <Dialog open={resumenAbierto} onClose={() => setResumenAbierto(false)} fullWidth maxWidth="sm" aria-labelledby="titulo-resumen">
        {elegido && (
          <Resumen movimiento={elegido} nombreAlmacen={nombreAlmacen} nombreArticulo={nombreArticulo}
            clientes={clientes.data} proveedores={proveedores.data} />
        )}
        <DialogActions><Button onClick={() => setResumenAbierto(false)}>Cerrar</Button></DialogActions>
      </Dialog>
    </>
  )
}

/** Everything that was saved of a movement, to read. They cannot be edited. */
function Resumen({ movimiento, nombreAlmacen, nombreArticulo, clientes, proveedores }: {
  movimiento: Movimiento; nombreAlmacen: (id?: number) => ReactNode; nombreArticulo: (id: number) => string
  clientes?: Opcion[]; proveedores?: Opcion[]
}) {
  const { tipo, almacenOrigenId, almacenDestinoId, clienteId, canal, formaPago, nroOrden, cotizacionDolar, descripcion, usuarioNombre, usuarioEmail, lineas } = movimiento
  const conPrecio = lineas.filter(({ precioUnitario }) => precioUnitario != null)
  const total = conPrecio.reduce((suma, { precioUnitario = 0, cantidad }) => suma + precioUnitario * cantidad, 0)
  return (
    <>
      <DialogTitle id="titulo-resumen">{TIPOS[tipo] ?? tipo} n.º {movimiento.id}</DialogTitle>
      <DialogContent>
        <Lista>
          <Dato label="Fecha">{fechaHora(movimiento.fecha)}</Dato>
          {/* The API also accepts an ajuste with only a destination */}
          {almacenOrigenId != null && <Dato label={tipos[tipo]?.origen ?? 'Almacén'}>{nombreAlmacen(almacenOrigenId)}</Dato>}
          {almacenDestinoId != null && <Dato label={tipos[tipo]?.destino ?? tipos[tipo]?.origen ?? 'Almacén'}>{nombreAlmacen(almacenDestinoId)}</Dato>}
          {clienteId != null && <Dato label="Cliente">{nombreDe(clientes, clienteId) ?? '-'}</Dato>}
          {formaPago && <Dato label="Forma de pago">{PAGOS[formaPago] ?? formaPago}</Dato>}
          {canal && <Dato label="Canal de venta">{CANALES[canal] ?? canal}</Dato>}
          {nroOrden && <Dato label="N.º de orden">{nroOrden}</Dato>}
          {cotizacionDolar != null && <Dato label="Cotización del dólar">{pesos(cotizacionDolar)}</Dato>}
          {descripcion && <Dato label="Nota">{descripcion}</Dato>}
          <Dato label="Registrado por">
            {usuarioNombre ?? '-'}
            {usuarioEmail && <Typography component="span" variant="body2" color="textSecondary" sx={{ display: 'block' }}>{usuarioEmail}</Typography>}
          </Dato>
        </Lista>

        <Typography variant="h6" component="h3" sx={{ mt: 3, mb: 1 }}>Productos</Typography>
        <Lista>
          {lineas.map(({ articuloId, proveedorId, cantidad, precioUnitario, precioDolares }) => (
            <Dato key={articuloId} label={(
              <>
                {nombreArticulo(articuloId)}
                {proveedorId != null && <Typography component="span" variant="body2" sx={{ display: 'block' }}>{nombreDe(proveedores, proveedorId)}</Typography>}
              </>
            )}>
              {tipo === 'ajuste' ? `Se contaron ${cantidad}`
                : precioDolares != null ? `${cuenta(precioDolares, cantidad, 'dolares')}${precioUnitario != null ? ` (${pesos(precioUnitario * cantidad)})` : ''}`
                  : precioUnitario != null ? cuenta(precioUnitario, cantidad, 'pesos')
                    : cantidad}
            </Dato>
          ))}
        </Lista>
        {conPrecio.length > 0 && (
          <Box sx={{ borderTop: 1, borderColor: 'divider', mt: 2, pt: 1.5, textAlign: 'right' }}>
            <Typography sx={{ fontSize: '1.375rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>Total: {pesos(total)}</Typography>
            {conPrecio.length < lineas.length && (
              <Typography variant="body2" color="textSecondary">Sin contar los productos que no tienen precio.</Typography>
            )}
          </Box>
        )}
      </DialogContent>
    </>
  )
}

/** Who it was bought from. The API only accepts the suppliers of the article. */
function Proveedor({ articuloId, proveedores, value, onChange }: {
  articuloId: number; proveedores?: Opcion[]; value?: number; onChange: (id?: number) => void
}) {
  const propios = useQuery({
    queryKey: ['articulo-proveedores', articuloId],
    queryFn: () => api<{ proveedorId: number }[]>(`/api/v1/articulos/${articuloId}/proveedores`),
  })
  return (
    <Buscador
      label="Proveedor (opcional)"
      size="small"
      sx={{ gridColumn: '1 / -1', my: 1 }}
      options={propios.data && proveedores?.filter(({ id }) => propios.data.some(({ proveedorId }) => proveedorId === id))}
      value={value ? [value] : []}
      onChange={([id]) => onChange(id)}
      error={propios.isError}
      helperText={propios.isError ? 'No se pudieron cargar los proveedores.'
        : propios.data?.length === 0 ? 'Este artículo no tiene proveedores. Se agregan al editarlo, en Inventario.' : undefined}
    />
  )
}
