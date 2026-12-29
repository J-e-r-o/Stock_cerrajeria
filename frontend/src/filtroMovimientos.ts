import type { Movimiento } from './pages/Movimientos'

/** Empty: that field does not filter. usuario is the email, or the name if there is none. */
export type Filtro = {
  desde: string; horaDesde: string; hasta: string; horaHasta: string
  tipo: string; formaPago: string; canal: string; usuario: string
  articulos: number[]; almacen: number[]; cliente: number[]; proveedor: number[]
}
export const SIN_FILTRO: Filtro = {
  desde: '', horaDesde: '', hasta: '', horaHasta: '',
  tipo: '', formaPago: '', canal: '', usuario: '',
  articulos: [], almacen: [], cliente: [], proveedor: [],
}

export const quien = ({ usuarioEmail, usuarioNombre }: Movimiento) => usuarioEmail ?? usuarioNombre

/** Dates in local time. Without an hour, the whole day; the last minute is included. */
export function cumple(filtro: Filtro, movimiento: Movimiento) {
  const momento = Date.parse(movimiento.fecha)
  const elegido = (ids: number[], ...propios: (number | undefined)[]) => !ids.length || propios.some((id) => id != null && ids.includes(id))
  return (!filtro.desde || momento >= Date.parse(`${filtro.desde}T${filtro.horaDesde || '00:00'}`))
    && (!filtro.hasta || momento <= Date.parse(`${filtro.hasta}T${filtro.horaHasta || '23:59'}:59.999`))
    && (!filtro.tipo || movimiento.tipo === filtro.tipo)
    && (!filtro.formaPago || movimiento.formaPago === filtro.formaPago)
    && (!filtro.canal || movimiento.canal === filtro.canal)
    && (!filtro.usuario || quien(movimiento) === filtro.usuario)
    && elegido(filtro.almacen, movimiento.almacenOrigenId, movimiento.almacenDestinoId)
    && elegido(filtro.cliente, movimiento.clienteId)
    // The product and its supplier, in the same line
    && movimiento.lineas.some(({ articuloId, proveedorId }) => elegido(filtro.articulos, articuloId) && elegido(filtro.proveedor, proveedorId))
}
