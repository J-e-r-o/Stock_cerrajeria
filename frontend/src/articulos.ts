import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export type Articulo = {
  id: number; sku: string; nombre: string; marca?: string;
  descripcion?: string; imagenUrl?: string; precioVenta?: number;
  precioVentaTarjeta?: number; precioVentaEfectivo?: number;
  ultimoPrecioCompra?: number; stockMinimo: number; estado: string;
  /** 'pesos' or 'dolares', of all its prices */
  moneda: string;
}

/** Formulas of the sale prices, and pesos per dollar. That one changes by itself, also with the page open */
export const usePreciosConfig = () => useQuery({
  queryKey: ['precios-config'],
  queryFn: () => api<{ formulaTarjeta: string; formulaEfectivo: string; cotizacionDolar?: number; cotizacionActualizada?: string }>('/api/v1/configuracion/precios'),
  refetchInterval: 10 * 60_000,
})

/** undefined for a price in dollars without knowing what the dollar costs */
export const enPesos = (precio: number, moneda: string, cotizacion?: number) =>
  moneda !== 'dolares' ? precio : cotizacion ? Number((precio * cotizacion).toFixed(2)) : undefined

/** Page of an article. Its code goes in the address, and can have spaces or slashes. */
export const rutaArticulo = (sku: string) => `/inventario/${encodeURIComponent(sku)}`

/** The API finds by id or by words: the search also brings the codes that contain this one */
export async function buscarArticulo(sku: string) {
  const encontrados = await api<Articulo[]>(`/api/v1/articulos?${new URLSearchParams({ q: sku })}`)
  const articulo = encontrados.find((item) => item.sku === sku)
  if (!articulo) throw new Error(`No existe el artículo ${sku}`)
  return articulo
}

/** Same operations as PriceFormulaService. Without Function() or eval: the CSP of nginx blocks them. */
export function calcularFormula(formula: string, compra: number) {
  const texto = formula.toLowerCase().replace(/\s+/g, '')
  const partes = texto.match(/(precio)?compra|\d+\.?\d*|\.\d+|[-+*/()]/g) ?? []
  if (partes.join('') !== texto) return null
  let i = 0
  const factor = (): number => {
    const parte = partes[i++]
    if (parte === '+') return factor()
    if (parte === '-') return -factor()
    if (parte === '(') {
      const valor = suma()
      return partes[i++] === ')' ? valor : NaN
    }
    return parte?.endsWith('compra') ? compra : Number(parte)
  }
  const producto = () => {
    let valor = factor()
    while (partes[i] === '*' || partes[i] === '/') valor = partes[i++] === '*' ? valor * factor() : valor / factor()
    return valor
  }
  const suma = () => {
    let valor = producto()
    while (partes[i] === '+' || partes[i] === '-') valor = partes[i++] === '+' ? valor + producto() : valor - producto()
    return valor
  }
  const resultado = suma()
  return i === partes.length && Number.isFinite(resultado) && resultado >= 0 ? Number(resultado.toFixed(2)) : null
}

// Still the price of the formula, not one set by hand. One cent of margin: the API may round the other way
export const sigueFormula = (precio: string | number, calculado: number | null) =>
  precio === '' || (calculado !== null && Math.abs(Number(precio) - calculado) < 0.015)
