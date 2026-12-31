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

/** For the API. Dates in local time: without an hour, the whole day. The last minute is included, and the API stops before "hasta". */
export function parametros({ desde, horaDesde, hasta, horaHasta, articulos, almacen, cliente, proveedor, ...textos }: Filtro) {
  const fin = hasta && new Date(`${hasta}T${horaHasta || '23:59'}`)
  if (fin) fin.setMinutes(fin.getMinutes() + 1)
  return new URLSearchParams([
    ['desde', desde && new Date(`${desde}T${horaDesde || '00:00'}`).toISOString()],
    ['hasta', fin && fin.toISOString()],
    ...Object.entries(textos),
    ...Object.entries({ articulo: articulos, almacen, cliente, proveedor }).flatMap(([campo, ids]) => ids.map((id) => [campo, String(id)])),
  ].filter(([, valor]) => valor))
}
