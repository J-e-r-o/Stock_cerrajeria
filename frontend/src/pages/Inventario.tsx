import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, MenuItem, Paper, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import LinkOutlined from '@mui/icons-material/LinkOutlined'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api } from '../api'

type Articulo = {
  id: number; sku: string; nombre: string; marca?: string;
  descripcion?: string; imagenUrl?: string; precioVenta?: number;
  ultimoPrecioCompra?: number; stockMinimo: number; estado: string;
}
type Stock = { articuloId: number; almacenId: number; cantidad: number }
type Categoria = { id: number; codigo: string; nombre: string }
type Proveedor = { id: number; nombre: string }
type Almacen = { id: number; nombre: string }
type ArticuloCategoria = { articuloId: number; categoriaId: number }
type ArticuloProveedor = { articuloId: number; proveedorId: number; precioCompra?: number }

export default function Inventario() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Articulo | null>(null)
  const [relationsArticle, setRelationsArticle] = useState<Articulo | null>(null)
  const [formError, setFormError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [marca, setMarca] = useState('')
  const [almacenId, setAlmacenId] = useState('')
  const [almacenInicialId, setAlmacenInicialId] = useState('')
  const [stockInicial, setStockInicial] = useState('0')
  const [proveedorIds, setProveedorIds] = useState<number[]>([])

  const articulos = useQuery({
    queryKey: ['articulos', busqueda, categoriaId, marca, almacenId],
    queryFn: () => {
      const params = new URLSearchParams()
      if (busqueda.trim()) params.set('q', busqueda.trim())
      if (categoriaId) params.set('categoriaId', categoriaId)
      if (marca) params.set('marca', marca)
      if (almacenId) params.set('almacenId', almacenId)
      const query = params.toString()
      return api<Articulo[]>(`/api/v1/articulos${query ? `?${query}` : ''}`)
    },
  })
  const todosLosArticulos = useQuery({
    queryKey: ['articulos-todos-marcas'],
    queryFn: () => api<Articulo[]>('/api/v1/articulos'),
  })
  const stock = useQuery({ queryKey: ['stock'], queryFn: () => api<Stock[]>('/api/v1/stock') })
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: () => api<Categoria[]>('/api/v1/categorias') })
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })
  const proveedores = useQuery({ queryKey: ['proveedores'], queryFn: () => api<Proveedor[]>('/api/v1/proveedores') })
  const articuloCategorias = useQuery({
    queryKey: ['articulo-categorias', relationsArticle?.id],
    queryFn: () => api<ArticuloCategoria[]>(`/api/v1/articulos/${relationsArticle?.id}/categorias`),
    enabled: !!relationsArticle,
  })
  const articuloProveedores = useQuery({
    queryKey: ['articulo-proveedores', relationsArticle?.id],
    queryFn: () => api<ArticuloProveedor[]>(`/api/v1/articulos/${relationsArticle?.id}/proveedores`),
    enabled: !!relationsArticle,
  })

  const save = useMutation({
    mutationFn: (body: Record<string, unknown> & { id?: number }) => {
      const { id, ...payload } = body
      return api<Articulo>(
        id ? `/api/v1/articulos/${id}` : '/api/v1/articulos',
        { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) },
      )
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['articulos'] })
      setOpen(false); setEditing(null); setFormError('')
    },
    onError: (error) => setFormError(error instanceof Error ? error.message : 'No se pudo guardar'),
  })
  const remove = useMutation({
    mutationFn: (id: number) => api<void>(`/api/v1/articulos/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['articulos'] }),
  })

  function openCreate() {
    setEditing(null)
    setAlmacenInicialId('')
    setStockInicial('0')
    setProveedorIds([])
    setFormError('')
    setOpen(true)
  }
  function openEdit(articulo: Articulo) { setEditing(articulo); setFormError(''); setOpen(true) }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const toNumber = (value: FormDataEntryValue | null) => value === '' || value === null ? null : Number(value)
    save.mutate({
      ...(editing ? { id: editing.id } : {}),
      sku: String(form.get('sku')),
      nombre: String(form.get('nombre')),
      marca: String(form.get('marca') || '') || null,
      descripcion: String(form.get('descripcion') || '') || null,
      imagenUrl: String(form.get('imagenUrl') || '') || null,
      precioVenta: toNumber(form.get('precioVenta')),
      ultimoPrecioCompra: toNumber(form.get('ultimoPrecioCompra')),
      stockMinimo: Number(form.get('stockMinimo') || 0),
      estado: String(form.get('estado')),
      ...(!editing ? {
        almacenInicialId: almacenInicialId ? Number(almacenInicialId) : null,
        stockInicial: Number(stockInicial || 0),
        proveedorIds,
      } : {}),
    })
  }

  const stockByArticle = new Map<number, number>()
  stock.data?.forEach((item) => stockByArticle.set(item.articuloId, (stockByArticle.get(item.articuloId) ?? 0) + item.cantidad))
  const marcas = [...new Set(todosLosArticulos.data?.map((item) => item.marca).filter((value): value is string => !!value))]
    .sort((a, b) => a.localeCompare(b))

  return (
    <>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">Inventario</Typography>
        <Button variant="contained" onClick={openCreate}>Nuevo artículo</Button>
      </Stack>
      {(articulos.isError || stock.isError) && <Alert severity="error" sx={{ mb: 2 }}>No se pudo cargar inventario o stock.</Alert>}

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField
            label="Buscar por SKU, nombre o marca"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            sx={{ flex: 1 }}
          />
          <TextField
            label="Categoría"
            select
            value={categoriaId}
            onChange={(event) => setCategoriaId(event.target.value)}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">Todas</MenuItem>
            {categorias.data?.map((categoria) => (
              <MenuItem key={categoria.id} value={categoria.id}>{categoria.nombre}</MenuItem>
            ))}
          </TextField>
          <TextField
            label="Marca"
            select
            value={marca}
            onChange={(event) => setMarca(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">Todas</MenuItem>
            {marcas.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
          </TextField>
          <TextField
            label="Almacén"
            select
            value={almacenId}
            onChange={(event) => setAlmacenId(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">Todos</MenuItem>
            {almacenes.data?.map((item) => <MenuItem key={item.id} value={item.id}>{item.nombre}</MenuItem>)}
          </TextField>
          {(busqueda || categoriaId || marca || almacenId) && (
            <Button variant="outlined" onClick={() => { setBusqueda(''); setCategoriaId(''); setMarca(''); setAlmacenId('') }}>
              Limpiar
            </Button>
          )}
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {articulos.data?.length ?? 0} resultado(s)
        </Typography>
      </Paper>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        {articulos.isLoading ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box> : (
          <Table>
            <TableHead><TableRow>
              <TableCell>SKU</TableCell><TableCell>Nombre</TableCell><TableCell>Marca</TableCell>
              <TableCell align="right">Stock</TableCell><TableCell align="right">Acciones</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {articulos.data?.map((articulo) => (
                <TableRow key={articulo.id}>
                  <TableCell>{articulo.sku}</TableCell><TableCell>{articulo.nombre}</TableCell>
                  <TableCell>{articulo.marca ?? '-'}</TableCell>
                  <TableCell align="right">{stockByArticle.get(articulo.id) ?? 0}</TableCell>
                  <TableCell align="right">
                    <IconButton aria-label="Vinculos" onClick={() => setRelationsArticle(articulo)}><LinkOutlined /></IconButton>
                    <IconButton aria-label="Editar" onClick={() => openEdit(articulo)}><EditOutlined /></IconButton>
                    <IconButton aria-label="Eliminar" onClick={() => {
                      if (window.confirm(`¿Eliminar ${articulo.nombre}?`)) remove.mutate(articulo.id)
                    }}><DeleteOutlined /></IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {!articulos.data?.length && (
                <TableRow><TableCell colSpan={5} align="center">No se encontraron artículos.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{editing ? 'Editar artículo' : 'Nuevo artículo'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              {formError && <Alert severity="error">{formError}</Alert>}
              <TextField name="sku" label="SKU" required defaultValue={editing?.sku ?? ''} />
              <TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre ?? ''} />
              <TextField name="marca" label="Marca" defaultValue={editing?.marca ?? ''} />
              <TextField name="descripcion" label="Descripción" multiline defaultValue={editing?.descripcion ?? ''} />
              <TextField name="imagenUrl" label="URL de imagen" defaultValue={editing?.imagenUrl ?? ''} />
              <Stack direction="row" spacing={2}>
                <TextField name="precioVenta" label="Precio venta" type="number" slotProps={{ htmlInput: { step: '0.01' } }} defaultValue={editing?.precioVenta ?? ''} fullWidth />
                <TextField name="ultimoPrecioCompra" label="Último precio compra" type="number" slotProps={{ htmlInput: { step: '0.01' } }} defaultValue={editing?.ultimoPrecioCompra ?? ''} fullWidth />
              </Stack>
              <TextField
                name="stockMinimo"
                label="Stock mínimo / umbral de alerta"
                helperText="0 también desactiva el umbral de reposición cuando hay stock."
                type="number"
                required
                slotProps={{ htmlInput: { min: 0 } }}
                defaultValue={editing?.stockMinimo ?? 0}
              />
              <TextField name="estado" label="Estado" select required defaultValue={editing?.estado ?? 'activo'}>
                <MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem>
              </TextField>
              {!editing && (
                <>
                  <TextField
                    label="Almacén inicial"
                    select
                    required
                    value={almacenInicialId}
                    onChange={(event) => setAlmacenInicialId(event.target.value)}
                  >
                    {almacenes.data?.map((almacen) => (
                      <MenuItem key={almacen.id} value={almacen.id}>{almacen.nombre}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="Stock inicial"
                    type="number"
                    required
                    value={stockInicial}
                    onChange={(event) => setStockInicial(event.target.value)}
                    slotProps={{ htmlInput: { min: 0 } }}
                  />
                  <TextField
                    label="Proveedores"
                    select
                    required
                    value={proveedorIds}
                    onChange={(event) => setProveedorIds(
                      typeof event.target.value === 'string'
                        ? event.target.value.split(',').map(Number)
                        : event.target.value as number[],
                    )}
                    slotProps={{ select: { multiple: true } }}
                  >
                    {proveedores.data?.map((proveedor) => (
                      <MenuItem key={proveedor.id} value={proveedor.id}>{proveedor.nombre}</MenuItem>
                    ))}
                  </TextField>
                </>
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="contained" loading={save.isPending}>{editing ? 'Guardar' : 'Crear'}</Button>
          </DialogActions>
        </Box>
      </Dialog>

      <RelationsDialog
        article={relationsArticle}
        categorias={categorias.data ?? []}
        proveedores={proveedores.data ?? []}
        articuloCategorias={articuloCategorias.data ?? []}
        articuloProveedores={articuloProveedores.data ?? []}
        onClose={() => setRelationsArticle(null)}
        onChanged={() => {
          queryClient.invalidateQueries({ queryKey: ['articulo-categorias', relationsArticle?.id] })
          queryClient.invalidateQueries({ queryKey: ['articulo-proveedores', relationsArticle?.id] })
        }}
      />
    </>
  )
}

function RelationsDialog({ article, categorias, proveedores, articuloCategorias, articuloProveedores, onClose, onChanged }: {
  article: Articulo | null; categorias: Categoria[]; proveedores: Proveedor[];
  articuloCategorias: ArticuloCategoria[]; articuloProveedores: ArticuloProveedor[];
  onClose: () => void; onChanged: () => void;
}) {
  const [categoriaId, setCategoriaId] = useState('')
  const [proveedorId, setProveedorId] = useState('')
  const [precio, setPrecio] = useState('')
  if (!article) return null

  async function addCategoria() {
    await api(`/api/v1/articulos/${article!.id}/categorias`, {
      method: 'POST', body: JSON.stringify({ articuloId: article!.id, categoriaId: Number(categoriaId) }),
    })
    onChanged()
  }
  async function addProveedor() {
    await api(`/api/v1/articulos/${article!.id}/proveedores`, {
      method: 'POST', body: JSON.stringify({ articuloId: article!.id, proveedorId: Number(proveedorId), precioCompra: precio ? Number(precio) : null }),
    })
    onChanged()
  }

  return (
    <Dialog open={!!article} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>Vínculos - {article.nombre}</DialogTitle>
      <DialogContent>
        <Stack spacing={3} sx={{ mt: 1 }}>
          <Box>
            <Typography variant="subtitle1">Categorías</Typography>
            <Stack direction="row" spacing={1} sx={{ my: 1 }}>
              <TextField select label="Categoría" value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} sx={{ minWidth: 220 }}>
                {categorias.map((item) => <MenuItem key={item.id} value={item.id}>{item.nombre}</MenuItem>)}
              </TextField>
              <Button variant="contained" disabled={!categoriaId} onClick={addCategoria}>Agregar</Button>
            </Stack>
            {articuloCategorias.map((item) => {
              const categoria = categorias.find((c) => c.id === item.categoriaId)
              return (
                <Stack key={item.categoriaId} direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography>{categoria?.nombre ?? item.categoriaId}</Typography>
                  <IconButton aria-label="Quitar categoría" onClick={async () => {
                    await api(`/api/v1/articulos/${article.id}/categorias/${item.categoriaId}`, { method: 'DELETE' })
                    onChanged()
                  }}><DeleteOutlined /></IconButton>
                </Stack>
              )
            })}
          </Box>
          <Box>
            <Typography variant="subtitle1">Proveedores</Typography>
            <Stack direction="row" spacing={1} sx={{ my: 1 }}>
              <TextField select label="Proveedor" value={proveedorId} onChange={(e) => setProveedorId(e.target.value)} sx={{ minWidth: 220 }}>
                {proveedores.map((item) => <MenuItem key={item.id} value={item.id}>{item.nombre}</MenuItem>)}
              </TextField>
              <TextField label="Precio compra" type="number" value={precio} onChange={(e) => setPrecio(e.target.value)} />
              <Button variant="contained" disabled={!proveedorId} onClick={addProveedor}>Agregar</Button>
            </Stack>
            {articuloProveedores.map((item) => {
              const proveedor = proveedores.find((p) => p.id === item.proveedorId)
              return (
                <Stack key={item.proveedorId} direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography>{proveedor?.nombre ?? item.proveedorId}{item.precioCompra != null ? ` - ${item.precioCompra}` : ''}</Typography>
                  <IconButton aria-label="Quitar proveedor" onClick={async () => {
                    await api(`/api/v1/articulos/${article.id}/proveedores/${item.proveedorId}`, { method: 'DELETE' })
                    onChanged()
                  }}><DeleteOutlined /></IconButton>
                </Stack>
              )
            })}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cerrar</Button></DialogActions>
    </Dialog>
  )
}
