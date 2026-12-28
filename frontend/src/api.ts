import { getSession, logout } from './auth'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

// Names of the fields as the forms show them, for the errors of the API
const CAMPOS: Record<string, string> = {
  imagenUrl: 'Imagen', sku: 'Código', codigo: 'Código', nombre: 'Nombre', name: 'Nombre', email: 'Email', marca: 'Marca',
  password: 'Contraseña', currentPassword: 'Contraseña actual', stockMinimo: 'Avisarme cuando queden',
  stockInicial: 'Cantidad', cantidad: 'Cantidad', articuloId: 'Artículo', lineas: 'Productos',
  ultimoPrecioCompra: 'Precio de compra', precioCompra: 'Precio de compra', precioUnitario: 'Precio', cotizacionDolar: 'Cotización del dólar',
  precioVentaTarjeta: 'Precio con tarjeta', precioVentaEfectivo: 'Precio con efectivo',
  formulaTarjeta: 'Fórmula con tarjeta', formulaEfectivo: 'Fórmula con efectivo',
  plazoEntregaDias: 'Plazo de entrega', estado: 'Estado', tipo: 'Tipo',
}
// "lineas[0].cantidad" -> "Cantidad"
const campo = (field: string) => CAMPOS[field.split('.').at(-1)!] ?? field

export const API = import.meta.env.VITE_API_URL ?? ''

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSession()
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (session?.token) headers.set('Authorization', `Bearer ${session.token}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  const response = await fetch(`${API}${path}`, { ...init, headers })
  if (!response.ok) {
    // Without a session it is the login itself that failed, and it shows its own error
    if (response.status === 401 && session) {
      logout()
      window.location.assign('/login?vencida')
    }
    let message = `No se pudo completar la operación (error ${response.status})`
    try {
      const body = await response.json()
      message = body.details ? Object.entries(body.details).map(([field, error]) => `${campo(field)}: ${error}`).join('. ') : body.error ?? message
    } catch {
      // Keep status-based fallback.
    }
    throw new ApiError(message, response.status)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}
