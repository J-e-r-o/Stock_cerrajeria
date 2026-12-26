import {
  Alert, Button, Chip, MenuItem, Paper, Skeleton, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api } from '../api'
import FilterButton from '../FilterButton'
import PageHeader from '../PageHeader'
import RowActions from '../RowActions'
import TableSkeleton from '../TableSkeleton'
import { toast } from '../toast'
import ConfirmDialog from '../ConfirmDialog'

type Articulo = { id: number; sku: string; nombre: string; marca?: string; stockMinimo: number }
type Stock = { articuloId: number; almacenId: number; cantidad: number }
type Categoria = { id: number; codigo: string; nombre: string }
type Almacen = { id: number; nombre: string }

export default function Inventario() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [deleting, setDeleting] = useState<Articulo | null>(null)
  // The filters live in the URL too, to find the same list after editing an article
  const [params] = useSearchParams()
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '')
  const [categoriaId, setCategoriaId] = useState(params.get('categoriaId') ?? '')
  const [marca, setMarca] = useState(params.get('marca') ?? '')
  const [almacenId, setAlmacenId] = useState(params.get('almacenId') ?? '')
  const query = new URLSearchParams(
    Object.entries({ q: busqueda.trim(), categoriaId, marca, almacenId }).filter(([, value]) => value),
  ).toString()
  const search = query && `?${query}`
  useEffect(() => { navigate({ search }, { replace: true }) }, [navigate, search])

  const articulos = useQuery({
    queryKey: ['articulos', search],
    queryFn: () => api<Articulo[]>(`/api/v1/articulos${search}`),
    // Searching keeps the table on screen instead of emptying it on every letter
    placeholderData: keepPreviousData,
  })
  const todosLosArticulos = useQuery({
    queryKey: ['articulos-todos-marcas'],
    queryFn: () => api<Articulo[]>('/api/v1/articulos'),
  })
  const stock = useQuery({ queryKey: ['stock'], queryFn: () => api<Stock[]>('/api/v1/stock') })
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: () => api<Categoria[]>('/api/v1/categorias') })
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })

  const remove = useMutation({
    mutationFn: (id: number) => api<void>(`/api/v1/articulos/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['articulos'] })
      setDeleting(null)
      toast('Artículo eliminado')
    },
  })

  const cargando = articulos.isLoading || stock.isLoading
  const stockTotal = new Map<number, number>()
  const stockVisible = new Map<number, number>()
  stock.data?.forEach((item) => {
    stockTotal.set(item.articuloId, (stockTotal.get(item.articuloId) ?? 0) + item.cantidad)
    if (!almacenId || item.almacenId === Number(almacenId)) {
      stockVisible.set(item.articuloId, (stockVisible.get(item.articuloId) ?? 0) + item.cantidad)
    }
  })
  const marcas = [...new Set(todosLosArticulos.data?.map((item) => item.marca).filter((value): value is string => !!value))]
    .sort((a, b) => a.localeCompare(b))

  const filtros = [
    { label: `Categoría: ${categorias.data?.find((item) => item.id === Number(categoriaId))?.nombre}`, valor: categoriaId, quitar: () => setCategoriaId('') },
    { label: `Marca: ${marca}`, valor: marca, quitar: () => setMarca('') },
    { label: `Almacén: ${almacenes.data?.find((item) => item.id === Number(almacenId))?.nombre}`, valor: almacenId, quitar: () => setAlmacenId('') },
  ].filter(({ valor }) => valor)

  return (
    <>
      <PageHeader action={<Button variant="contained" component={Link} to="/inventario/nuevo" state={{ search }}>Nuevo artículo</Button>} />
      {(articulos.isError || stock.isError) && <Alert severity="error" sx={{ mb: 2 }}>No se pudo cargar inventario o stock.</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, mb: 2 }}>
        <TextField
          label="Buscar por nombre, código o marca"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          sx={{ flex: 1 }}
        />
        <FilterButton
          count={filtros.length}
          onClear={() => filtros.forEach(({ quitar }) => quitar())}
          restore={() => { setCategoriaId(categoriaId); setMarca(marca); setAlmacenId(almacenId) }}
        >
          <TextField
            label="Categoría"
            select
            value={categoriaId}
            onChange={(event) => setCategoriaId(event.target.value)}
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
          >
            <MenuItem value="">Todas</MenuItem>
            {marcas.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
          </TextField>
          <TextField
            label="Almacén"
            select
            value={almacenId}
            onChange={(event) => setAlmacenId(event.target.value)}
          >
            <MenuItem value="">Todos</MenuItem>
            {almacenes.data?.map((item) => <MenuItem key={item.id} value={item.id}>{item.nombre}</MenuItem>)}
          </TextField>
        </FilterButton>
      </Stack>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
        <Typography variant="body2" color="textSecondary">
          {articulos.isLoading ? <Skeleton width={90} /> : `${articulos.data?.length ?? 0} resultado(s)`}
        </Typography>
        {filtros.map(({ label, quitar }) => <Chip key={label} label={label} onDelete={quitar} />)}
      </Stack>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table sx={{ transition: 'opacity 150ms ease-out', opacity: articulos.isPlaceholderData ? 0.6 : 1 }}>
            <TableHead><TableRow>
              <TableCell>Código</TableCell><TableCell>Nombre</TableCell><TableCell>Marca</TableCell>
              <TableCell align="right">Stock</TableCell><TableCell align="right">Acciones</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {cargando ? <TableSkeleton columns={5} height={44} /> : articulos.data?.map((articulo) => (
                <TableRow key={articulo.id}>
                  <TableCell data-label="Código">{articulo.sku}</TableCell><TableCell data-label="Nombre">{articulo.nombre}</TableCell>
                  <TableCell data-label="Marca">{articulo.marca ?? '-'}</TableCell>
                  <TableCell data-label="Stock" align="right">
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
                      {stock.data && <StockChip total={stockTotal.get(articulo.id) ?? 0} minimo={articulo.stockMinimo} />}
                      <span>{stock.data ? stockVisible.get(articulo.id) ?? 0 : '-'}</span>
                    </Stack>
                  </TableCell>
                  <TableCell data-label="" align="right">
                    <RowActions item="artículo" name={articulo.nombre} onEdit={() => navigate(`/inventario/${articulo.id}`, { state: { search } })} onDelete={() => setDeleting(articulo)} />
                  </TableCell>
                </TableRow>
              ))}
              {!cargando && !articulos.isError && !articulos.data?.length && (
                <TableRow><TableCell colSpan={5} align="center">No se encontraron artículos.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
      </Paper>

      {deleting && (
        <ConfirmDialog
          title="Eliminar artículo"
          loading={remove.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id)}
        >
          ¿Eliminar {deleting.nombre}?
        </ConfirmDialog>
      )}
    </>
  )
}

// The minimum applies to all warehouses together, same rule as Reposición
function StockChip({ total, minimo }: { total: number; minimo: number }) {
  if (total === 0) return <Chip size="small" color="error" label="Sin stock" />
  if (total <= minimo) return <Chip size="small" color="warning" label="Stock bajo" />
  return null
}
