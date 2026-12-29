import ArrowBack from '@mui/icons-material/ArrowBack'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import { Box, Button, Divider, Link as Enlace, MenuItem, Paper, Skeleton, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useBeforeUnload, useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { buscarArticulo, calcularFormula, enPesos, rutaArticulo, sigueFormula, usePreciosConfig, type Articulo } from '../articulos'
import { getSession } from '../auth'
import ConfirmDialog from '../ConfirmDialog'
import { importe, pesos } from '../format'
import Buscador from '../Buscador'
import CampoImagen from '../CampoImagen'
import CampoNumero from '../CampoNumero'
import { formValues } from '../formValues'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import { toast } from '../toast'
import { useAgregar, usePedido, useRegreso, type Item } from '../useAgregar'

export type Opcion = { id: number; nombre: string }

const dosColumnas = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }

/** Page to create an article or, with a code in the URL, to edit it */
export default function EditarArticulo() {
  const { sku } = useParams()
  // Inventario sends its search, to come back to the same list. The summary sends its own state, to get it back.
  const { state } = useLocation()
  const { pedido } = usePedido()
  const volver: string = pedido?.volver ?? state?.volver ?? `/inventario${state?.search ?? ''}`
  const estado: object | undefined = pedido?.estado ?? state?.estado
  const articulo = useQuery({
    queryKey: ['articulos', 'editar', sku],
    queryFn: () => buscarArticulo(sku!),
    enabled: !!sku,
    // The form takes its values only once, so it must never start from an old copy
    gcTime: 0,
  })

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      <PageHeader
        title={sku ? 'Editar artículo' : 'Nuevo artículo'}
        action={<Button component={Link} to={volver} state={estado} startIcon={<ArrowBack />}>Volver</Button>}
      />
      {sku && !articulo.data ? (
        articulo.isError
          ? <LoadError queries={[articulo]}>No se pudo cargar el artículo.</LoadError>
          : <Skeleton variant="rounded" height={420} />
      ) : (
        <Formulario articulo={articulo.data} volver={volver} estado={estado}>
          {(agregar, creado) => articulo.data && <Relaciones articuloId={articulo.data.id} moneda={articulo.data.moneda} agregar={agregar} creado={creado} />}
        </Formulario>
      )}
    </Box>
  )
}

type Agregar = { agregar: ReturnType<typeof useAgregar>; creado: ReturnType<typeof useRegreso>['creado'] }
// Values of the form, and formValues of when it was opened, to know if there are changes
type Borrador = { valores: Record<string, string>; inicial: string }

/** children goes between the fields and the buttons, outside the form */
function Formulario({ articulo, volver, estado, children }: { articulo?: Articulo; volver: string; estado?: object; children: (agregar: Agregar['agregar'], creado: Agregar['creado']) => ReactNode }) {
  const navigate = useNavigate()
  const { pedido, regresar } = usePedido()
  const form = useRef<HTMLFormElement>(null)
  const initial = useRef('')
  const saved = useRef(false)
  const { borrador, creado } = useRegreso<Borrador>()
  const agregar = useAgregar((): Borrador => {
    saved.current = true
    return { valores: Object.fromEntries(new FormData(form.current!)) as Record<string, string>, inicial: initial.current }
  })
  /** First value of a field: the draft, the article or empty */
  const valor = (campo: string, delArticulo?: string | number) => borrador?.valores[campo] ?? delArticulo ?? ''
  const elegidos = (campo: string) => [
    ...(borrador?.valores[campo] || '').split(',').filter(Boolean).map(Number),
    ...(creado?.campo === campo ? [creado.id] : []),
  ]
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Opcion[]>('/api/v1/almacenes'), enabled: !articulo })
  const proveedores = useQuery({ queryKey: ['proveedores'], queryFn: () => api<Opcion[]>('/api/v1/proveedores'), enabled: !articulo })
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: () => api<Opcion[]>('/api/v1/categorias'), enabled: !articulo })
  const formulas = usePreciosConfig()
  const cotizacion = formulas.data?.cotizacionDolar
  const [moneda, setMoneda] = useState(String(valor('moneda', articulo?.moneda ?? 'pesos')))
  const [precioCompra, setPrecioCompra] = useState(valor('ultimoPrecioCompra', articulo?.ultimoPrecioCompra))
  const [precioTarjeta, setPrecioTarjeta] = useState(valor('precioVentaTarjeta', articulo?.precioVentaTarjeta))
  const [precioEfectivo, setPrecioEfectivo] = useState(valor('precioVentaEfectivo', articulo?.precioVentaEfectivo))
  const enDolares = moneda === 'dolares' ? ' (US$)' : ''
  // The last one that was not empty, to know if the sale prices came from it
  const compraAnterior = useRef(precioCompra)
  const calcular = (formula: string | undefined, compra: string | number) =>
    formula && compra !== '' ? calcularFormula(formula, Number(compra)) : null
  /** What a price in dollars is in pesos */
  const equivale = (precio: string | number) => {
    const valor = moneda === 'dolares' && precio !== '' ? enPesos(Number(precio), moneda, cotizacion) : undefined
    return valor === undefined ? '' : `Son ${pesos(valor)}. `
  }
  const ayuda = (formula: string | undefined, precio: string | number, cambiar: (precio: number) => void) => {
    const calculado = calcular(formula, precioCompra)
    return (
      <>
        {equivale(precio)}
        {calculado !== null && !sigueFormula(precio, calculado) && (
          <Enlace component="button" type="button" onClick={() => cambiar(calculado)}>
            Restablecer precio de la fórmula: {importe(calculado, moneda)}
          </Enlace>
        )}
      </>
    )
  }
  const save = useMutation({
    mutationFn: (body: object) => api<Articulo>(
      articulo ? `/api/v1/articulos/${articulo.id}` : '/api/v1/articulos',
      { method: articulo ? 'PUT' : 'POST', body: JSON.stringify(body) },
    ),
    onSuccess: ({ id, sku, nombre }) => {
      toast(articulo ? 'Cambios guardados' : `${nombre} se agregó al inventario`)
      saved.current = true
      if (pedido) regresar(id)
      // Its page has another address if the code changed
      else navigate(articulo && volver === rutaArticulo(articulo.sku) ? rutaArticulo(sku) : volver, { state: estado })
    },
  })

  const [inicial] = useState(borrador?.inicial)
  useEffect(() => { initial.current = inicial ?? formValues(form.current!) }, [inicial])
  // Without a session there is nothing to stay for: it is the way to the login
  const unsaved = useCallback(
    () => !saved.current && !!form.current && !!getSession() && formValues(form.current) !== initial.current, [])
  const blocker = useBlocker(unsaved)
  useBeforeUnload(useCallback((event) => { if (unsaved()) event.preventDefault() }, [unsaved]))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '') || null
    const number = (name: string) => text(name) === null ? null : Number(data.get(name))
    save.mutate({
      sku: text('sku'),
      nombre: text('nombre'),
      marca: text('marca'),
      descripcion: text('descripcion'),
      // Empty removes the one it had: the API ignores null
      imagenUrl: data.get('imagenUrl'),
      precioVentaTarjeta: precioTarjeta === '' ? null : Number(precioTarjeta),
      precioVentaEfectivo: precioEfectivo === '' ? null : Number(precioEfectivo),
      ultimoPrecioCompra: precioCompra === '' ? null : Number(precioCompra),
      moneda,
      stockMinimo: number('stockMinimo'),
      estado: text('estado'),
      ...(!articulo && {
        almacenInicialId: number('almacenInicialId'),
        stockInicial: number('stockInicial'),
        proveedorIds: text('proveedorIds')?.split(',').map(Number) ?? [],
        categoriaIds: text('categoriaIds')?.split(',').map(Number) ?? [],
      }),
    })
  }

  return (
    <Stack spacing={3}>
      <LoadError queries={[almacenes, proveedores, categorias]}>No se pudieron cargar los almacenes, los proveedores o las categorías.</LoadError>
      <Stack component="form" id="articulo" ref={form} onSubmit={submit} spacing={3}>
        <Tarjeta title="Datos">
          <Box sx={dosColumnas}>
            <TextField name="nombre" label="Nombre" required defaultValue={valor('nombre', articulo?.nombre ?? pedido?.nombre)} sx={{ gridColumn: '1 / -1' }} />
            <TextField name="sku" label="Código" required defaultValue={valor('sku', articulo?.sku)} />
            <TextField name="marca" label="Marca (opcional)" defaultValue={valor('marca', articulo?.marca)} />
            <TextField name="moneda" label="Moneda de los precios" select value={moneda} onChange={(event) => setMoneda(event.target.value)}
              error={moneda === 'dolares' && !!formulas.data && !cotizacion}
              helperText={moneda !== 'dolares' || !formulas.data ? undefined
                : cotizacion ? `A ${pesos(cotizacion)} por dólar, según el BROU.` : 'Todavía no se pudo obtener la cotización del dólar del BROU. Intente de nuevo más tarde.'}>
              <MenuItem value="pesos">Pesos</MenuItem><MenuItem value="dolares">Dólares</MenuItem>
            </TextField>
            <CampoNumero name="ultimoPrecioCompra" label={`Último precio de compra${enDolares} (opcional)`} decimales={10} value={precioCompra} helperText={equivale(precioCompra)}
              onChange={(value) => {
                setPrecioCompra(value)
                if (value === '') return
                const { formulaTarjeta, formulaEfectivo } = formulas.data ?? {}
                const tarjeta = calcular(formulaTarjeta, value)
                const efectivo = calcular(formulaEfectivo, value)
                if (tarjeta !== null && sigueFormula(precioTarjeta, calcular(formulaTarjeta, compraAnterior.current))) setPrecioTarjeta(tarjeta)
                if (efectivo !== null && sigueFormula(precioEfectivo, calcular(formulaEfectivo, compraAnterior.current))) setPrecioEfectivo(efectivo)
                compraAnterior.current = value
              }} />
            <CampoNumero name="precioVentaTarjeta" label={`Precio de venta con tarjeta${enDolares}`} value={precioTarjeta} onChange={setPrecioTarjeta} helperText={ayuda(formulas.data?.formulaTarjeta, precioTarjeta, setPrecioTarjeta)} />
            <CampoNumero name="precioVentaEfectivo" label={`Precio de venta con efectivo${enDolares}`} value={precioEfectivo} onChange={setPrecioEfectivo} helperText={ayuda(formulas.data?.formulaEfectivo, precioEfectivo, setPrecioEfectivo)} />
          </Box>
        </Tarjeta>

        <Tarjeta title="Stock">
          <Box sx={dosColumnas}>
            {!articulo && (
              <>
                <Buscador name="almacenInicialId" label="Almacén" required options={almacenes.data}
                  defaultValue={elegidos('almacenInicialId').slice(-1)} agregar={agregar('almacen', 'almacenInicialId')} />
                <CampoNumero name="stockInicial" label="Cantidad" decimales={0} required defaultValue={valor('stockInicial', 0)} />
                <Buscador name="proveedorIds" label="Proveedores" multiple required options={proveedores.data}
                  defaultValue={elegidos('proveedorIds')} agregar={agregar('proveedor', 'proveedorIds')} />
                <Buscador name="categoriaIds" label="Categorías" multiple required options={categorias.data}
                  defaultValue={elegidos('categoriaIds')} agregar={agregar('categoria', 'categoriaIds')} />
              </>
            )}
            <CampoNumero
              name="stockMinimo"
              label="Stock mínimo"
              helperText="Se avisa al llegar a esta cantidad. Con 0, solo al agotarse."
              decimales={0}
              required
              defaultValue={valor('stockMinimo', articulo?.stockMinimo ?? 0)}
            />
          </Box>
        </Tarjeta>

        <Tarjeta title="Más datos">
          <Box sx={dosColumnas}>
            <TextField name="descripcion" label="Descripción (opcional)" multiline defaultValue={valor('descripcion', articulo?.descripcion)} sx={{ gridColumn: '1 / -1' }} />
            <CampoImagen name="imagenUrl" defaultValue={String(valor('imagenUrl', articulo?.imagenUrl))} />
            <TextField name="estado" label="Estado" select required defaultValue={valor('estado', articulo?.estado ?? 'activo')} helperText="Inactivo: deja de aparecer en Inventario, Movimientos y Reposición.">
              <MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem>
            </TextField>
          </Box>
        </Tarjeta>
      </Stack>
      {children(agregar, creado)}

      <Stack direction={{ xs: 'column-reverse', sm: 'row' }} sx={{ gap: 1, justifyContent: 'flex-end' }}>
        <Button component={Link} to={volver} state={estado}>Cancelar</Button>
        <Button type="submit" form="articulo" variant="contained" loading={save.isPending}>{articulo ? 'Guardar cambios' : 'Crear artículo'}</Button>
      </Stack>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="¿Salir sin guardar?"
        action="Salir sin guardar"
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      >
        Se perderán los datos ingresados.
      </ConfirmDialog>
    </Stack>
  )
}

const ALINSTANTE = 'Los cambios se guardan automáticamente.'

/** Categories and suppliers of an existing article. Each change is saved right away. */
function Relaciones({ articuloId, moneda, agregar, creado }: { articuloId: number; moneda: string } & Pick<Agregar, 'agregar' | 'creado'>) {
  const queryClient = useQueryClient()
  const url = `/api/v1/articulos/${articuloId}`
  const nuevo = (item: Item) => creado?.campo === item ? [creado.id] : []
  const [categoriaId, setCategoriaId] = useState(() => nuevo('categoria'))
  const [proveedorId, setProveedorId] = useState(() => nuevo('proveedor'))
  const [precio, setPrecio] = useState('')
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: () => api<Opcion[]>('/api/v1/categorias') })
  const proveedores = useQuery({ queryKey: ['proveedores'], queryFn: () => api<Opcion[]>('/api/v1/proveedores') })
  const propias = useQuery({
    queryKey: ['articulo-categorias', articuloId],
    queryFn: () => api<{ categoriaId: number }[]>(`${url}/categorias`),
  })
  const propios = useQuery({
    queryKey: ['articulo-proveedores', articuloId],
    queryFn: () => api<{ proveedorId: number; precioCompra?: number }[]>(`${url}/proveedores`),
  })
  const change = useMutation({
    mutationFn: ({ path, body }: { path: string; body?: object; done: string; deshacer?: { path: string; body: object; done: string } }) =>
      api<unknown>(url + path, body ? { method: 'POST', body: JSON.stringify({ articuloId, ...body }) } : { method: 'DELETE' }),
    onSuccess: (_, { done, deshacer }) => {
      queryClient.invalidateQueries({ queryKey: ['articulo-categorias', articuloId] })
      queryClient.invalidateQueries({ queryKey: ['articulo-proveedores', articuloId] })
      toast(done, 'success', deshacer && (() => change.mutate(deshacer)))
    },
  })
  const nombre = (opciones: Opcion[] | undefined, id: number) => opciones?.find((item) => item.id === id)?.nombre ?? id

  return (
    <>
      <LoadError queries={[propias, propios, categorias, proveedores]}>No se pudieron cargar las categorías o los proveedores.</LoadError>
      <Tarjeta title="Categorías" hint={ALINSTANTE}>
        {propias.data?.map((item) => (
          <Fila key={item.categoriaId} text={nombre(categorias.data, item.categoriaId)} disabled={change.isPending}
            onRemove={() => change.mutate({
              path: `/categorias/${item.categoriaId}`, done: 'Categoría quitada',
              deshacer: { path: '/categorias', body: { categoriaId: item.categoriaId }, done: 'Categoría agregada' },
            })} />
        ))}
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, mt: 1 }}>
          <Buscador label="Categoría" options={categorias.data} value={categoriaId} onChange={setCategoriaId} sx={{ flex: 1 }}
            deshabilitadas={propias.data?.map((item) => item.categoriaId)} agregar={agregar('categoria', 'categoria')} />
          <Button variant="outlined" disabled={!categoriaId.length || change.isPending} onClick={() => change.mutate(
            { path: '/categorias', body: { categoriaId: categoriaId[0] }, done: 'Categoría agregada' },
            { onSuccess: () => setCategoriaId([]) },
          )}>Agregar categoría</Button>
        </Stack>
      </Tarjeta>
      <Tarjeta title="Proveedores" hint={ALINSTANTE}>
        {propios.data?.map((item) => (
          <Fila key={item.proveedorId} disabled={change.isPending}
            text={`${nombre(proveedores.data, item.proveedorId)}${item.precioCompra != null ? ` - ${importe(item.precioCompra, moneda)}` : ''}`}
            onRemove={() => change.mutate({
              path: `/proveedores/${item.proveedorId}`, done: 'Proveedor quitado',
              deshacer: { path: '/proveedores', body: { proveedorId: item.proveedorId, precioCompra: item.precioCompra ?? null }, done: 'Proveedor agregado' },
            })} />
        ))}
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, mt: 1 }}>
          <Buscador label="Proveedor" options={proveedores.data} value={proveedorId} onChange={setProveedorId} sx={{ flex: 1 }}
            agregar={agregar('proveedor', 'proveedor')} />
          <CampoNumero label={`Precio de compra${moneda === 'dolares' ? ' (US$)' : ''} (opcional)`} value={precio} onChange={setPrecio} sx={{ flex: 1 }} />
          <Button variant="outlined" disabled={!proveedorId.length || change.isPending} onClick={() => change.mutate(
            { path: '/proveedores', body: { proveedorId: proveedorId[0], precioCompra: precio ? Number(precio) : null }, done: 'Proveedor agregado' },
            { onSuccess: () => { setProveedorId([]); setPrecio('') } },
          )}>Agregar proveedor</Button>
        </Stack>
      </Tarjeta>
    </>
  )
}

export function Tarjeta({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography variant="h6" component="h2" sx={{ mb: hint ? 0 : 2 }}>{title}</Typography>
      {hint && <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>{hint}</Typography>}
      {children}
    </Paper>
  )
}

function Fila({ text, disabled, onRemove }: { text: ReactNode; disabled: boolean; onRemove: () => void }) {
  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 2, py: 0.5 }}>
        <Typography>{text}</Typography>
        <Button color="error" startIcon={<DeleteOutlined />} aria-label={`Quitar ${text}`} disabled={disabled} onClick={onRemove}>Quitar</Button>
      </Stack>
      <Divider sx={{ mb: 1 }} />
    </>
  )
}
