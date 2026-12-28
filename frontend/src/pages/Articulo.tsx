import ArrowBack from '@mui/icons-material/ArrowBack'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import { Alert, Box, Button, Divider, MenuItem, Paper, Skeleton, Stack, TextField, Typography } from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useBeforeUnload, useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import { api } from '../api'
import { getSession } from '../auth'
import ConfirmDialog from '../ConfirmDialog'
import { pesos } from '../format'
import { formValues } from '../formValues'
import PageHeader from '../PageHeader'
import { toast } from '../toast'

type Articulo = {
  id: number; sku: string; nombre: string; marca?: string;
  descripcion?: string; imagenUrl?: string; precioVenta?: number;
  precioVentaTarjeta?: number; precioVentaEfectivo?: number;
  ultimoPrecioCompra?: number; stockMinimo: number; estado: string;
}
type Opcion = { id: number; nombre: string }

function calcularFormula(formula: string, precioCompra: number) {
  try {
    const expresion = formula
      .replace(/precioCompra|compra/gi, '__COMPRA__')
      .replace(/__COMPRA__/gi, 'precioCompra')
    if (!/^[0-9+\-*\/().\s_a-zA-Z]+$/.test(expresion) || /[a-zA-Z]/.test(expresion.replace(/precioCompra/g, ''))) return null
    const resultado = Function('precioCompra', `"use strict"; return (${expresion})`)(precioCompra)
    return Number.isFinite(resultado) && resultado >= 0 ? Number(resultado.toFixed(2)) : null
  } catch {
    return null
  }
}

const dosColumnas = { display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }

/** Page to create an article or, with an id in the URL, to edit it */
export default function Articulo() {
  const { id } = useParams()
  // Inventario sends its search, to come back to the same list
  const inventario = `/inventario${useLocation().state?.search ?? ''}`
  const articulo = useQuery({
    queryKey: ['articulos', 'id', id],
    queryFn: () => api<Articulo>(`/api/v1/articulos/${id}`),
    enabled: !!id,
    // The form takes its values only once, so it must never start from an old copy
    gcTime: 0,
  })

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      <PageHeader
        title={id ? 'Editar artículo' : 'Nuevo artículo'}
        action={<Button component={Link} to={inventario} startIcon={<ArrowBack />}>Volver al inventario</Button>}
      />
      {id && !articulo.data ? (
        articulo.isError
          ? <Alert severity="error">No se pudo cargar el artículo.</Alert>
          : <Skeleton variant="rounded" height={420} />
      ) : (
        <>
          <Formulario articulo={articulo.data} inventario={inventario} />
          {articulo.data && <Relaciones articuloId={articulo.data.id} />}
        </>
      )}
    </Box>
  )
}

function Formulario({ articulo, inventario }: { articulo?: Articulo; inventario: string }) {
  const navigate = useNavigate()
  const form = useRef<HTMLFormElement>(null)
  const initial = useRef('')
  const saved = useRef(false)
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Opcion[]>('/api/v1/almacenes'), enabled: !articulo })
  const proveedores = useQuery({ queryKey: ['proveedores'], queryFn: () => api<Opcion[]>('/api/v1/proveedores'), enabled: !articulo })
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: () => api<Opcion[]>('/api/v1/categorias'), enabled: !articulo })
  const formulas = useQuery({
    queryKey: ['precios-config'],
    queryFn: () => api<{ formulaTarjeta: string; formulaEfectivo: string }>('/api/v1/configuracion/precios'),
  })
  const [precioCompra, setPrecioCompra] = useState(articulo?.ultimoPrecioCompra ?? '')
  const [precioTarjeta, setPrecioTarjeta] = useState(articulo?.precioVentaTarjeta ?? '')
  const [precioEfectivo, setPrecioEfectivo] = useState(articulo?.precioVentaEfectivo ?? '')
  const save = useMutation({
    mutationFn: (body: object) => api<Articulo>(
      articulo ? `/api/v1/articulos/${articulo.id}` : '/api/v1/articulos',
      { method: articulo ? 'PUT' : 'POST', body: JSON.stringify(body) },
    ),
    onSuccess: ({ nombre }) => {
      toast(articulo ? 'Cambios guardados' : `${nombre} se agregó al inventario`)
      saved.current = true
      navigate(inventario)
    },
  })

  useEffect(() => { initial.current = formValues(form.current!) }, [])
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
      imagenUrl: text('imagenUrl'),
      precioVentaTarjeta: precioTarjeta === '' ? null : Number(precioTarjeta),
      precioVentaEfectivo: precioEfectivo === '' ? null : Number(precioEfectivo),
      ultimoPrecioCompra: precioCompra === '' ? null : Number(precioCompra),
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
    <Stack component="form" ref={form} onSubmit={submit} spacing={3}>
      <Tarjeta title="Datos">
        <Box sx={dosColumnas}>
          <TextField name="nombre" label="Nombre" required defaultValue={articulo?.nombre ?? ''} sx={{ gridColumn: '1 / -1' }} />
          <TextField name="sku" label="Código (SKU)" required defaultValue={articulo?.sku ?? ''} />
          <TextField name="ultimoPrecioCompra" label="Último precio de compra (opcional)" type="number" slotProps={{ htmlInput: { min: 0, step: 'any' } }} value={precioCompra}
            onChange={(event) => {
              const value = event.target.value
              setPrecioCompra(value)
              const compra = Number(value)
              if (value !== '' && Number.isFinite(compra) && formulas.data) {
                const tarjeta = calcularFormula(formulas.data.formulaTarjeta, compra)
                const efectivo = calcularFormula(formulas.data.formulaEfectivo, compra)
                if (tarjeta !== null) setPrecioTarjeta(tarjeta)
                if (efectivo !== null) setPrecioEfectivo(efectivo)
              }
            }} />
          <TextField name="precioVentaTarjeta" label="Precio de venta con tarjeta" type="number" value={precioTarjeta} onChange={(event) => setPrecioTarjeta(event.target.value)} slotProps={{ htmlInput: { min: 0, step: '0.01' } }} />
          <TextField name="precioVentaEfectivo" label="Precio de venta con efectivo" type="number" value={precioEfectivo} onChange={(event) => setPrecioEfectivo(event.target.value)} slotProps={{ htmlInput: { min: 0, step: '0.01' } }} />
        </Box>
      </Tarjeta>

      <Tarjeta title="Stock">
        <Box sx={dosColumnas}>
          {!articulo && (
            <>
              <TextField name="almacenInicialId" label="¿En qué almacén está?" select required defaultValue="">
                {almacenes.data?.map(({ id, nombre }) => <MenuItem key={id} value={id}>{nombre}</MenuItem>)}
              </TextField>
              <TextField name="stockInicial" label="¿Cuántos hay?" type="number" required defaultValue={0} slotProps={{ htmlInput: { min: 0 } }} />
              <TextField name="proveedorIds" label="Proveedores" select required defaultValue={[]} slotProps={{ select: { multiple: true } }}>
                {proveedores.data?.map(({ id, nombre }) => <MenuItem key={id} value={id}>{nombre}</MenuItem>)}
              </TextField>
              <TextField name="categoriaIds" label="Categorías" select required defaultValue={[]} slotProps={{ select: { multiple: true } }}>
                {categorias.data?.map(({ id, nombre }) => <MenuItem key={id} value={id}>{nombre}</MenuItem>)}
              </TextField>
            </>
          )}
          <TextField
            name="stockMinimo"
            label="Avisarme cuando queden"
            helperText="Con 0, avisa recién cuando se termina."
            type="number"
            required
            slotProps={{ htmlInput: { min: 0 } }}
            defaultValue={articulo?.stockMinimo ?? 0}
          />
        </Box>
      </Tarjeta>

      <Tarjeta title="Más datos">
        <Box sx={dosColumnas}>
          <TextField name="descripcion" label="Descripción (opcional)" multiline defaultValue={articulo?.descripcion ?? ''} sx={{ gridColumn: '1 / -1' }} />
          <TextField name="imagenUrl" label="Dirección web de la imagen (opcional)" defaultValue={articulo?.imagenUrl ?? ''} />
          <TextField name="estado" label="Estado" select required defaultValue={articulo?.estado ?? 'activo'}>
            <MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem>
          </TextField>
        </Box>
      </Tarjeta>

      <Stack direction={{ xs: 'column-reverse', sm: 'row' }} sx={{ gap: 1, justifyContent: 'flex-end' }}>
        <Button component={Link} to={inventario}>Cancelar</Button>
        <Button type="submit" variant="contained" loading={save.isPending}>{articulo ? 'Guardar cambios' : 'Crear artículo'}</Button>
      </Stack>

      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title="¿Salir sin guardar?"
          action="Salir sin guardar"
          onClose={blocker.reset}
          onConfirm={blocker.proceed}
        >
          Se pierde lo que completaste.
        </ConfirmDialog>
      )}
    </Stack>
  )
}

/** Categories and suppliers of an existing article. Each change is saved right away. */
function Relaciones({ articuloId }: { articuloId: number }) {
  const queryClient = useQueryClient()
  const url = `/api/v1/articulos/${articuloId}`
  const [categoriaId, setCategoriaId] = useState('')
  const [proveedorId, setProveedorId] = useState('')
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
    mutationFn: ({ path, body }: { path: string; body?: object; done: string }) =>
      api<unknown>(url + path, body ? { method: 'POST', body: JSON.stringify({ articuloId, ...body }) } : { method: 'DELETE' }),
    onSuccess: (_, { done }) => {
      queryClient.invalidateQueries({ queryKey: ['articulo-categorias', articuloId] })
      queryClient.invalidateQueries({ queryKey: ['articulo-proveedores', articuloId] })
      toast(done)
    },
  })
  const nombre = (opciones: Opcion[] | undefined, id: number) => opciones?.find((item) => item.id === id)?.nombre ?? id

  return (
    <Stack spacing={3} sx={{ mt: 4 }}>
      {(propias.isError || propios.isError) && <Alert severity="error">No se pudieron cargar las categorías o los proveedores.</Alert>}
      <Tarjeta title="Categorías">
        {propias.data?.map((item) => (
          <Fila key={item.categoriaId} text={nombre(categorias.data, item.categoriaId)} disabled={change.isPending}
            onRemove={() => change.mutate({ path: `/categorias/${item.categoriaId}`, done: 'Categoría quitada' })} />
        ))}
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, mt: 1 }}>
          <TextField select label="Categoría" value={categoriaId} onChange={(event) => setCategoriaId(event.target.value)} sx={{ flex: 1 }}>
            {categorias.data?.map(({ id, nombre }) => (
              <MenuItem key={id} value={id} disabled={propias.data?.some((item) => item.categoriaId === id)}>{nombre}</MenuItem>
            ))}
          </TextField>
          <Button variant="outlined" disabled={!categoriaId || change.isPending} onClick={() => change.mutate(
            { path: '/categorias', body: { categoriaId: Number(categoriaId) }, done: 'Categoría agregada' },
            { onSuccess: () => setCategoriaId('') },
          )}>Agregar categoría</Button>
        </Stack>
      </Tarjeta>
      <Tarjeta title="Proveedores">
        {propios.data?.map((item) => (
          <Fila key={item.proveedorId} disabled={change.isPending}
            text={`${nombre(proveedores.data, item.proveedorId)}${item.precioCompra != null ? ` - ${pesos(item.precioCompra)}` : ''}`}
            onRemove={() => change.mutate({ path: `/proveedores/${item.proveedorId}`, done: 'Proveedor quitado' })} />
        ))}
        <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, mt: 1 }}>
          <TextField select label="Proveedor" value={proveedorId} onChange={(event) => setProveedorId(event.target.value)} sx={{ flex: 1 }}>
            {proveedores.data?.map(({ id, nombre }) => <MenuItem key={id} value={id}>{nombre}</MenuItem>)}
          </TextField>
          <TextField label="Precio de compra (opcional)" type="number" value={precio} onChange={(event) => setPrecio(event.target.value)} sx={{ flex: 1 }} />
          <Button variant="outlined" disabled={!proveedorId || change.isPending} onClick={() => change.mutate(
            { path: '/proveedores', body: { proveedorId: Number(proveedorId), precioCompra: precio ? Number(precio) : null }, done: 'Proveedor agregado' },
            { onSuccess: () => { setProveedorId(''); setPrecio('') } },
          )}>Agregar proveedor</Button>
        </Stack>
      </Tarjeta>
    </Stack>
  )
}

function Tarjeta({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      <Typography variant="h6" component="h2" sx={{ mb: 2 }}>{title}</Typography>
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
