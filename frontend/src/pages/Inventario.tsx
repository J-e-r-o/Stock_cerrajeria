import {
  Alert, Button, Chip, Menu, MenuItem, Paper, Skeleton, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { api } from '../api'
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
  const [almacenId, setAlmacenId] = useState(params.get('almacenId') ?? '')
  const [categoriaMenu, setCategoriaMenu] = useState<HTMLElement | null>(null)
  const query = new URLSearchParams(
    Object.entries({ q: busqueda.trim(), categoriaId, almacenId }).filter(([, value]) => value),
  ).toString()
  const search = query && `?${query}`
  useEffect(() => { navigate({ search }, { replace: true }) }, [navigate, search])

  const articulos = useQuery({
    queryKey: ['articulos', search],
    queryFn: () => api<Articulo[]>(`/api/v1/articulos${search}`),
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
  const filtros = [
    { label: `Categoría: ${categorias.data?.find((item) => item.id === Number(categoriaId))?.nombre}`, valor: categoriaId, quitar: () => setCategoriaId('') },
    { label: `Almacén: ${almacenes.data?.find((item) => item.id === Number(almacenId))?.nombre}`, valor: almacenId, quitar: () => setAlmacenId('') },
  ].filter(({ valor }) => valor)

  return (
    <>
      <PageHeader action={<Button variant="contained" component={Link} to="/inventario/nuevo" state={{ search }}>Nuevo artículo</Button>} />
      {(articulos.isError || stock.isError) && <Alert severity="error" sx={{ mb: 2 }}>No se pudo cargar inventario o stock.</Alert>}

      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, mb: 2 }}>
        <TextField
          label="Buscar por nombre o código"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          sx={{ flex: 1 }}
        />
      </Stack>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 1 }}>
        <Typography variant="body2" sx={{ mr: 1 }}>Almacén:</Typography>
        <Button size="small" variant={!almacenId ? 'contained' : 'outlined'} onClick={() => setAlmacenId('')}>Todos</Button>
        {almacenes.data?.map((almacen) => (
          <Button
            key={almacen.id}
            size="small"
            variant={almacenId === String(almacen.id) ? 'contained' : 'outlined'}
            onClick={() => setAlmacenId(almacenId === String(almacen.id) ? '' : String(almacen.id))}
          >
            {almacen.nombre}
          </Button>
        ))}
      </Stack>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', mb: 2 }}>
        <Typography variant="body2">Categoría:</Typography>
        <Button
          size="small"
          variant={categoriaId ? 'contained' : 'outlined'}
          endIcon={<KeyboardArrowDown />}
          onClick={(event) => setCategoriaMenu(event.currentTarget)}
        >
          {categorias.data?.find((categoria) => String(categoria.id) === categoriaId)?.nombre ?? 'Todas'}
        </Button>
        <Menu
          anchorEl={categoriaMenu}
          open={!!categoriaMenu}
          onClose={() => setCategoriaMenu(null)}
        >
          <MenuItem
            selected={!categoriaId}
            onClick={() => { setCategoriaId(''); setCategoriaMenu(null) }}
          >
            Todas
          </MenuItem>
          {categorias.data?.map((categoria) => (
            <MenuItem
              key={categoria.id}
              selected={categoriaId === String(categoria.id)}
              onClick={() => { setCategoriaId(String(categoria.id)); setCategoriaMenu(null) }}
            >
              {categoria.nombre}
            </MenuItem>
          ))}
        </Menu>
      </Stack>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
        <Typography variant="body2" color="textSecondary">
          {articulos.isLoading ? <Skeleton width={90} /> : `${articulos.data?.length ?? 0} resultado(s)`}
        </Typography>
        {filtros.map(({ label, quitar }) => <Chip key={label} label={label} onDelete={quitar} />)}
      </Stack>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead><TableRow>
              <TableCell>Código</TableCell><TableCell>Nombre</TableCell>
              <TableCell align="right">Stock</TableCell><TableCell align="right">Acciones</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {cargando ? <TableSkeleton columns={4} height={44} /> : articulos.data?.map((articulo) => (
                <TableRow key={articulo.id}>
                  <TableCell data-label="Código">{articulo.sku}</TableCell><TableCell data-label="Nombre">{articulo.nombre}</TableCell>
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
                <TableRow><TableCell colSpan={4} align="center">No se encontraron artículos.</TableCell></TableRow>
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
