import { api } from './api'

export type Articulo = {
  id: number; sku: string; nombre: string; marca?: string;
  descripcion?: string; imagenUrl?: string; precioVenta?: number;
  precioVentaTarjeta?: number; precioVentaEfectivo?: number;
  ultimoPrecioCompra?: number; stockMinimo: number; estado: string;
}

/** Page of an article. Its code goes in the address, and can have spaces or slashes. */
export const rutaArticulo = (sku: string) => `/inventario/${encodeURIComponent(sku)}`

/** The API finds by id or by words: the search also brings the codes that contain this one */
export async function buscarArticulo(sku: string) {
  const encontrados = await api<Articulo[]>(`/api/v1/articulos?${new URLSearchParams({ q: sku })}`)
  const articulo = encontrados.find((item) => item.sku === sku)
  if (!articulo) throw new Error(`No existe el artículo ${sku}`)
  return articulo
}
