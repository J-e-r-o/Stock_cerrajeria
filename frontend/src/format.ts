const formatoPesos = new Intl.NumberFormat('es-UY', { style: 'currency', currency: 'UYU' })
const formatoDolares = new Intl.NumberFormat('es-UY', { style: 'currency', currency: 'USD' })

/** Types of movement as people read them */
export const TIPOS: Record<string, string> = {
  entrada: 'Entrada', venta: 'Venta', consumo: 'Consumo', perdida: 'Pérdida', transferencia: 'Transferencia', ajuste: 'Ajuste',
}

export const CANALES: Record<string, string> = { mostrador: 'Mostrador', mercado_libre: 'Mercado Libre', shopify: 'Shopify' }
export const PAGOS: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta' }

const formatoNumero = new Intl.NumberFormat('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const pesos = (valor: number) => formatoPesos.format(valor)
export const dolares = (valor: number) => formatoDolares.format(valor)
/** What several cost, spelled out: 796,80 × 20 = 15.936,00 pesos */
export const cuenta = (precio: number, cantidad: number, moneda: string) =>
  `${formatoNumero.format(precio)} × ${cantidad} = ${formatoNumero.format(precio * cantidad)} ${moneda === 'dolares' ? 'dólares' : 'pesos'}`
/** A price of an article, in its currency */
export const importe = (valor: number, moneda?: string) => (moneda === 'dolares' ? dolares : pesos)(valor)

// Local date as YYYY-MM-DD (the Swedish format). toISOString is UTC: from 21:00 in Uruguay it gives the next day
export const hoy = () => new Date().toLocaleDateString('sv-SE')

// An empty date field gives ''. T00:00 makes it local: without a time it would be UTC
const local = (dia: string, formato?: Intl.DateTimeFormatOptions) => dia ? new Date(`${dia}T00:00`).toLocaleDateString('es-UY', formato) : '...'

export const fechaHora = (momento: string) => new Date(momento).toLocaleString('es-UY', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' })
export const fecha = (dia: string) => local(dia)
export const mes = (periodo: string) => local(periodo && `${periodo}-01`, { month: 'long', year: 'numeric' })
