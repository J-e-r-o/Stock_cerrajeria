import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Informes from './Informes'
import Movimientos from './Movimientos'
import Panel from './Panel'

const respuestas: Record<string, unknown> = {
  '/api/v1/movimientos': [{
    id: 1, fecha: '2026-12-20T15:00:00Z', tipo: 'entrada', almacenDestinoId: 1,
    lineas: [{ articuloId: 10, proveedorId: 20, cantidad: 4, precioDolares: 7.5 }],
  }],
  '/api/v1/almacenes': [{ id: 1, codigo: 'L', nombre: 'Local' }],
  '/api/v1/articulos': [{ id: 10, sku: 'C1', nombre: 'Candado', estado: 'activo', precioVentaEfectivo: 166, precioVentaTarjeta: 220 }],
  '/api/v1/articulos/10/proveedores': [{ proveedorId: 20 }],
  '/api/v1/proveedores': [{ id: 20, nombre: 'Yale' }, { id: 21, nombre: 'Otro proveedor' }],
  '/api/v1/clientes': [{ id: 30, nombre: 'Edificio Mar' }],
  '/api/v1/stock': [{ articuloId: 10, almacenId: 1, cantidad: 5 }],
  '/api/v1/configuracion/precios': { formulaTarjeta: 'compra * 2', formulaEfectivo: 'compra * 1.5' },
  '/api/v1/dashboard': {
    valorStock: 1500, cantidadArticulos: 12, articulosConPocoStock: 1,
    topProductos: [{ id: 10, sku: 'C1', nombre: 'Candado', stock: 5, stockMinimo: 1 }],
    alertasStock: [{ id: 11, sku: 'L1', nombre: 'Llave', stock: 0, stockMinimo: 2 }],
  },
  '/api/v1/informes': {
    ventasPorCategoria: [{ categoria: 'Candados', cantidad: 2, valor: 300 }],
    distribucionStockPorCategoria: [{ categoria: 'Llaves', cantidad: 8 }],
    entradasYSalidas: [{ tipo: 'Entradas', cantidad: 5, valor: 50 }],
  },
}
const pedidos: { url: string; metodo?: string; cuerpo?: unknown }[] = []

beforeEach(() => {
  pedidos.length = 0
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    pedidos.push({ url, metodo: init?.method, cuerpo: init?.body && JSON.parse(String(init.body)) })
    return Response.json(respuestas[url.split('?')[0]] ?? {})
  })
})
afterEach(cleanup)

function abrir(pagina: ReactNode, ruta = '/') {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={createMemoryRouter([{ path: '*', element: pagina }], { initialEntries: [ruta] })} />
    </QueryClientProvider>,
  )
}

const elegir = async (campo: string | RegExp, opcion: string) => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: campo }))
  fireEvent.click(await screen.findByRole('option', { name: opcion }))
}
const escribir = (campo: RegExp, value: string) => fireEvent.change(screen.getByLabelText(campo), { target: { value } })
const enviado = (url: string) => waitFor(() => {
  const pedido = pedidos.find((item) => item.url === url && item.metodo)
  expect(pedido).toBeTruthy()
  return pedido!.cuerpo
})

async function nuevoMovimiento(tipo: RegExp) {
  abrir(<Movimientos />, '/movimientos')
  await screen.findByText(/4 × Candado/)
  fireEvent.click(screen.getByRole('button', { name: 'Registrar movimiento' }))
  fireEvent.click(await screen.findByRole('button', { name: tipo }))
}

test('una entrada en dólares manda la cotización y el proveedor', async () => {
  await nuevoMovimiento(/Llegó mercadería/)
  await elegir(/A qué almacén/, 'Local')
  await elegir(/En qué moneda/, 'Dólares')
  escribir(/Cotización/, '40.5')
  await elegir(/Artículo/, 'C1 - Candado')
  escribir(/Cantidad/, '3')
  escribir(/Costo c\/u \(US\$\)/, '10')
  expect(screen.getByText(/405,00/)).toBeTruthy()

  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Proveedor/ }))
  await screen.findByRole('option', { name: 'Yale' })
  expect(screen.queryByRole('option', { name: 'Otro proveedor' })).toBeNull()
  fireEvent.click(screen.getByRole('option', { name: 'Yale' }))
  fireEvent.click(screen.getByRole('button', { name: 'Registrar entrada' }))

  expect(await enviado('/api/v1/movimientos')).toEqual({
    tipo: 'entrada', almacenDestinoId: 1, cotizacionDolar: 40.5,
    lineas: [{ articuloId: 10, proveedorId: 20, cantidad: 3, precioUnitario: 10 }],
  })
})

test('una venta manda el cliente y el precio según cómo se pagó', async () => {
  await nuevoMovimiento(/Se vendió algo/)
  await elegir(/De qué almacén/, 'Local')
  await elegir(/Cómo pagó/, 'Tarjeta')
  await elegir(/Artículo/, 'C1 - Candado')
  await elegir(/Cliente/, 'Edificio Mar')
  fireEvent.click(screen.getByRole('button', { name: 'Registrar venta' }))

  expect(await enviado('/api/v1/movimientos')).toEqual({
    tipo: 'venta', almacenOrigenId: 1, clienteId: 30, canal: 'mostrador',
    lineas: [{ articuloId: 10, cantidad: 1, precioUnitario: 220 }],
  })
})

test('la lista muestra el proveedor y el costo en dólares', async () => {
  abrir(<Movimientos />, '/movimientos')
  expect(await screen.findByText(/7,50 c\/u · Yale/)).toBeTruthy()
})

test('el Panel muestra el resumen y guarda las fórmulas', async () => {
  abrir(<Panel />)
  expect(await screen.findByText(/1\.500,00/)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Llave' }).getAttribute('href')).toBe('/inventario/L1')

  const tarjeta = await screen.findByDisplayValue('compra * 2')
  fireEvent.change(tarjeta, { target: { value: 'compra * 3' } })
  fireEvent.submit(tarjeta.closest('form')!)
  expect(await enviado('/api/v1/configuracion/precios')).toEqual({ formulaTarjeta: 'compra * 3', formulaEfectivo: 'compra * 1.5' })
})

test('el Informe pide las fechas de la dirección', async () => {
  abrir(<Informes />, '/informe?desde=2026-12-01&hasta=2026-12-15')
  expect(await screen.findByText('Candados')).toBeTruthy()
  expect(screen.getByText(/300,00/)).toBeTruthy()
  expect(screen.getByText('Entradas')).toBeTruthy()
  expect(pedidos.map(({ url }) => url)).toContain('/api/v1/informes?desde=2026-12-01&hasta=2026-12-15')
})
