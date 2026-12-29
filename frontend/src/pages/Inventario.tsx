import {
  Box, Button, Chip, Link, Paper, Skeleton, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router'
import { api } from '../api'
import { rutaArticulo } from '../articulos'
import Buscador from '../Buscador'
import { importe } from '../format'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import TableSkeleton from '../TableSkeleton'

type Articulo = {
  id: number; sku: string; nombre: string; stockMinimo: number; estado: string
  precioVentaEfectivo?: number; precioVentaTarjeta?: number; moneda: string
}
export type Stock = { articuloId: number; almacenId: number; cantidad: number }
type Categoria = { id: number; codigo: string; nombre: string }
type Almacen = { id: number; nombre: string }

// The theme closes each card on its last cell, which here is hidden on a phone
const ultimaEnCelular = { '@media screen and (max-width: 899.95px)': { '&&&&&': { pb: 2, borderBottom: 1, borderColor: 'divider' } } }

export default function Inventario() {
  const navigate = useNavigate()
  // The filters live in the URL too, to find the same list after editing an article
  const [params] = useSearchParams()
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '')
  const [categoriaId, setCategoriaId] = useState(params.get('categoriaId') ?? '')
  const [almacenId, setAlmacenId] = useState(params.get('almacenId') ?? '')
  const [inactivos, setInactivos] = useState(params.has('inactivos'))
  const query = new URLSearchParams(
    Object.entries({ q: busqueda.trim(), categoriaId, almacenId, inactivos: inactivos ? '1' : '' }).filter(([, value]) => value),
  ).toString()
  const search = query && `?${query}`
  useEffect(() => { navigate({ search }, { replace: true }) }, [navigate, search])

  const articulos = useQuery({
    queryKey: ['articulos', search],
    queryFn: () => api<Articulo[]>(`/api/v1/articulos${search}`),
    // The list stays while the next search loads
    placeholderData: keepPreviousData,
  })
  const stock = useQuery({ queryKey: ['stock'], queryFn: () => api<Stock[]>('/api/v1/stock') })
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: () => api<Categoria[]>('/api/v1/categorias') })
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })

  const cargando = articulos.isLoading || stock.isLoading
  const visibles = articulos.data?.filter(({ estado }) => (estado === 'inactivo') === inactivos)
  const cantidadInactivos = articulos.data?.filter(({ estado }) => estado === 'inactivo').length ?? 0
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
    { label: 'Inactivos', valor: inactivos, quitar: () => setInactivos(false) },
  ].filter(({ valor }) => valor)

  return (
    <>
      <PageHeader action={<Button variant="contained" component={RouterLink} to="/inventario/nuevo" state={{ search }}>Nuevo artículo</Button>} />
      <LoadError queries={[articulos, stock]}>No se pudo cargar el inventario o el stock.</LoadError>

      <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, mb: 2 }}>
        <TextField
          label="Buscar por nombre o código"
          value={busqueda}
          onChange={(event) => setBusqueda(event.target.value)}
          sx={{ flex: 1 }}
        />
      </Stack>
      {/* On a phone they slide in one line: wrapping when they load would push the list down */}
      <Stack direction="row" sx={{ gap: 1, flexWrap: { xs: 'nowrap', md: 'wrap' }, overflowX: { xs: 'auto', md: 'visible' }, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' }, '& > *': { flexShrink: 0 }, alignItems: 'center', minHeight: 44, mb: 1 }}>
        <Typography variant="body2" sx={{ mr: 1 }}>Almacén:</Typography>
        <Button size="small" aria-pressed={!almacenId} variant={!almacenId ? 'contained' : 'outlined'} onClick={() => setAlmacenId('')}>Todos</Button>
        {almacenes.data?.map((almacen) => (
          <Button
            key={almacen.id}
            size="small"
            aria-pressed={almacenId === String(almacen.id)}
            variant={almacenId === String(almacen.id) ? 'contained' : 'outlined'}
            onClick={() => setAlmacenId(almacenId === String(almacen.id) ? '' : String(almacen.id))}
          >
            {almacen.nombre}
          </Button>
        ))}
      </Stack>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', minHeight: 44, mb: 2 }}>
        <Buscador label="Categoría" size="small" options={categorias.data} value={categoriaId ? [Number(categoriaId)] : []}
          onChange={([id]) => setCategoriaId(id ? String(id) : '')} sx={{ width: 260 }} />
        {(cantidadInactivos > 0 || inactivos) && (
          <Button size="small" aria-pressed={inactivos} variant={inactivos ? 'contained' : 'outlined'} onClick={() => setInactivos(!inactivos)} sx={{ flexShrink: 0 }}>
            Inactivos ({cantidadInactivos})
          </Button>
        )}
      </Stack>
      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
        <Typography variant="body2" color="textSecondary">
          {articulos.isLoading ? <Skeleton width={90} /> : visibles?.length === 1 ? '1 artículo' : `${visibles?.length ?? 0} artículos`}
        </Typography>
        {filtros.map(({ label, quitar }) => <Chip key={label} label={label} onDelete={quitar} />)}
      </Stack>

      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead><TableRow>
              <TableCell>Artículo</TableCell><TableCell align="right">Precio</TableCell>
              <TableCell align="right">Stock</TableCell><TableCell align="right">Acciones</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {cargando ? <TableSkeleton columns={4} height={44} /> : visibles?.map((articulo) => (
                <TableRow key={articulo.id}>
                  <TableCell data-label="Artículo">
                    <Box>
                      <Link component={RouterLink} to={rutaArticulo(articulo.sku)} state={{ search }} sx={{ fontWeight: 600 }}>{articulo.nombre}</Link>
                      <Typography variant="body2" color="textSecondary">{articulo.sku}</Typography>
                    </Box>
                  </TableCell>
                  <TableCell data-label="Precio" align="right">
                    <Box>
                      <Typography>{articulo.precioVentaEfectivo == null ? '-' : importe(articulo.precioVentaEfectivo, articulo.moneda)}</Typography>
                      {articulo.precioVentaTarjeta != null && <Typography variant="body2" color="textSecondary">Tarjeta {importe(articulo.precioVentaTarjeta, articulo.moneda)}</Typography>}
                    </Box>
                  </TableCell>
                  <TableCell data-label="Stock" align="right" sx={ultimaEnCelular}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
                      {stock.data && <StockChip total={stockTotal.get(articulo.id) ?? 0} minimo={articulo.stockMinimo} />}
                      <span>{stock.data ? stockVisible.get(articulo.id) ?? 0 : '-'}</span>
                    </Stack>
                  </TableCell>
                  {/* On a phone it is inside the article, that the name opens */}
                  <TableCell align="right" sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                    <Button component={RouterLink} to={`${rutaArticulo(articulo.sku)}/editar`} state={{ search }} startIcon={<EditOutlined />} aria-label={`Editar ${articulo.nombre}`}>Editar</Button>
                  </TableCell>
                </TableRow>
              ))}
              {!cargando && !articulos.isError && !visibles?.length && (
                <TableRow><TableCell colSpan={4} align="center">
                  {query ? 'Ningún artículo coincide con la búsqueda.' : 'Todavía no hay artículos. Use "Nuevo artículo" para agregar el primero.'}
                </TableCell></TableRow>
              )}
            </TableBody>
          </Table>
      </Paper>

    </>
  )
}

// The minimum applies to all warehouses together, same rule as Reposición
export function StockChip({ total, minimo }: { total: number; minimo: number }) {
  if (total === 0) return <Chip size="small" color="error" label="Sin stock" />
  if (total <= minimo) return <Chip size="small" color="warning" label="Stock bajo" />
  return null
}
