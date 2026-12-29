import ArrowBack from '@mui/icons-material/ArrowBack'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { Box, Button, Chip, Divider, Skeleton, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { api } from '../api'
import { buscarArticulo, rutaArticulo } from '../articulos'
import { Miniatura } from '../CampoImagen'
import { importe } from '../format'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import { Tarjeta, type Opcion } from './Articulo'
import { StockChip, type Stock } from './Inventario'

/** What an article is made of, to read. Editing is another page. */
export default function ArticuloResumen() {
  const sku = useParams().sku!
  // The list it comes from, to go back to it as it was
  const { state } = useLocation()
  const articulo = useQuery({
    // Not the key of the form, that must never start from this copy
    queryKey: ['articulos', 'resumen', sku],
    queryFn: () => buscarArticulo(sku),
    gcTime: 0,
  })
  const id = articulo.data?.id
  const stock = useQuery({ queryKey: ['stock'], queryFn: () => api<Stock[]>('/api/v1/stock') })
  const almacenes = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Opcion[]>('/api/v1/almacenes') })
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: () => api<Opcion[]>('/api/v1/categorias') })
  const proveedores = useQuery({ queryKey: ['proveedores'], queryFn: () => api<Opcion[]>('/api/v1/proveedores') })
  const propias = useQuery({
    queryKey: ['articulo-categorias', id],
    queryFn: () => api<{ categoriaId: number }[]>(`/api/v1/articulos/${id}/categorias`),
    enabled: !!id,
  })
  const propios = useQuery({
    queryKey: ['articulo-proveedores', id],
    queryFn: () => api<{ proveedorId: number; precioCompra?: number }[]>(`/api/v1/articulos/${id}/proveedores`),
    enabled: !!id,
  })
  const queries = [articulo, stock, almacenes, categorias, proveedores, propias, propios]
  const nombre = (opciones: Opcion[] | undefined, buscado: number) => opciones?.find((item) => item.id === buscado)?.nombre ?? buscado
  const { data } = articulo
  const precio = (valor?: number) => valor == null ? '-' : importe(valor, data?.moneda)
  const existencias = stock.data?.filter((item) => item.articuloId === id && item.cantidad > 0) ?? []
  const total = existencias.reduce((suma, { cantidad }) => suma + cantidad, 0)

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      <PageHeader
        title={data?.nombre ?? 'Artículo'}
        action={(
          <Stack direction="row" sx={{ gap: 1, flexShrink: 0 }}>
            <Button component={Link} to={state?.volver ?? `/inventario${state?.search ?? ''}`} startIcon={<ArrowBack />}>Volver</Button>
            <Button variant="contained" component={Link} to={`${rutaArticulo(sku)}/editar`} state={{ volver: rutaArticulo(sku), estado: state }} startIcon={<EditOutlined />}>Editar</Button>
          </Stack>
        )}
      />
      <LoadError queries={queries}>No se pudo cargar todo el artículo.</LoadError>
      {queries.some(({ isLoading }) => isLoading) ? <Skeleton variant="rounded" height={420} /> : data && (
        <Stack spacing={3}>
          <Tarjeta title="Datos">
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 3 }}>
              {data.imagenUrl && <Miniatura src={data.imagenUrl} alt={`Imagen de ${data.nombre}`} lado={200} />}
              <Box sx={{ flex: 1 }}>
                <Lista>
                  <Dato label="Código">{data.sku}</Dato>
                  {data.marca && <Dato label="Marca">{data.marca}</Dato>}
                  <Dato label="Categorías">{propias.data?.map((item) => nombre(categorias.data, item.categoriaId)).join(', ') || '-'}</Dato>
                  {data.estado === 'inactivo' && <Dato label="Estado"><Chip size="small" label="Inactivo" /></Dato>}
                </Lista>
                {data.descripcion && <Typography sx={{ mt: 2, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{data.descripcion}</Typography>}
              </Box>
            </Stack>
          </Tarjeta>

          <Tarjeta title="Precios">
            <Lista>
              <Dato label="Venta con efectivo">{precio(data.precioVentaEfectivo)}</Dato>
              <Dato label="Venta con tarjeta">{precio(data.precioVentaTarjeta)}</Dato>
              <Dato label="Última compra">{precio(data.ultimoPrecioCompra)}</Dato>
            </Lista>
          </Tarjeta>

          {stock.data && (
            <Tarjeta title="Stock">
              <Lista>
                {existencias.map((item) => (
                  <Dato key={item.almacenId} label={nombre(almacenes.data, item.almacenId)}>{item.cantidad}</Dato>
                ))}
                <Dato label="Total">
                  <StockChip total={total} minimo={data.stockMinimo} /> <strong>{total}</strong>
                </Dato>
                <Dato label="Stock mínimo">{data.stockMinimo}</Dato>
              </Lista>
            </Tarjeta>
          )}

          {propios.data && (
            <Tarjeta title="Proveedores">
              {propios.data.length ? (
                <Lista>
                  {propios.data.map((item) => (
                    <Dato key={item.proveedorId} label={nombre(proveedores.data, item.proveedorId)}>{precio(item.precioCompra)}</Dato>
                  ))}
                </Lista>
              ) : <Typography color="textSecondary">No tiene proveedores.</Typography>}
            </Tarjeta>
          )}
        </Stack>
      )}
    </Box>
  )
}

export const Lista = ({ children }: { children: ReactNode }) => (
  <Stack component="dl" spacing={1} divider={<Divider component="div" role="presentation" />} sx={{ m: 0 }}>{children}</Stack>
)

export function Dato({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
      <Typography component="dt" color="textSecondary">{label}</Typography>
      <Typography component="dd" sx={{ m: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{children}</Typography>
    </Stack>
  )
}
