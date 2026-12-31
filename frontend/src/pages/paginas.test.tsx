import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Articulo from './Articulo'
import ArticuloResumen from './ArticuloResumen'
import Catalogos from './Catalogos'
import Cierre from './Cierre'
import Informes from './Informes'
import Movimientos from './Movimientos'
import Panel from './Panel'
import Personal from './Personal'
import { onToast } from '../toast'

const respuestas: Record<string, unknown> = {
  '/api/v1/movimientos': { total: 2, movimientos: [{
    id: 1, fecha: '2026-12-20T15:00:00Z', tipo: 'entrada', almacenDestinoId: 1, cotizacionDolar: 40, usuarioNombre: 'Ana', descripcion: 'Factura 88',
    lineas: [{ articuloId: 10, proveedorId: 20, cantidad: 4, precioUnitario: 300, precioDolares: 7.5 }, { articuloId: 13, cantidad: 3 }],
  }, {
    id: 2, fecha: '2026-12-19T15:00:00Z', tipo: 'venta', almacenOrigenId: 1, formaPago: 'tarjeta', lineas: [{ articuloId: 11, cantidad: 1, precioUnitario: 425.25 }],
  }] },
  '/api/v1/movimientos/usuarios': [{ usuario: 'ana@test.local', nombre: 'Ana' }],
  '/api/v1/almacenes': [{ id: 1, nombre: 'Local' }, { id: 2, nombre: 'Depósito' }],
  '/api/v1/articulos': [{ id: 10, sku: 'C1', nombre: 'Candado', estado: 'activo', precioVentaEfectivo: 166, precioVentaTarjeta: 220, moneda: 'pesos' },
    { id: 11, sku: 'I1', nombre: 'Importado', estado: 'activo', precioVentaEfectivo: 10.5, moneda: 'dolares' },
    { id: 13, sku: 'P1', nombre: 'Pila', estado: 'activo', precioVentaEfectivo: 48, moneda: 'pesos' },
    { id: 14, sku: 'S1', nombre: 'Sin precio', estado: 'activo', moneda: 'pesos' },
    { id: 12, sku: 'N1', nombre: 'Agotado', estado: 'activo', moneda: 'pesos' },
  ],
  '/api/v1/articulos/10/proveedores': [{ proveedorId: 20 }],
  '/api/v1/articulos/10/categorias': [],
  '/api/v1/categorias': [],
  '/api/v1/proveedores': [{ id: 20, nombre: 'Yale', telefonos: ['+59829081234'], plazoEntregaDias: 7, estado: 'activo' }, { id: 21, nombre: 'Otro proveedor', telefonos: [] }],
  '/api/v1/proveedores/20': { id: 20 },
  '/api/v1/clientes': [{ id: 30, nombre: 'Edificio Mar', telefonos: ['+59891022933'], estado: 'activo' }],
  '/api/v1/clientes/30': { id: 30 },
  '/api/v1/stock': [{ articuloId: 10, almacenId: 1, cantidad: 5 }, { articuloId: 11, almacenId: 2, cantidad: 2 }, { articuloId: 12, almacenId: 1, cantidad: 0 }, { articuloId: 13, almacenId: 2, cantidad: 9 }, { articuloId: 14, almacenId: 2, cantidad: 9 }],
  '/api/v1/configuracion/precios': { formulaTarjeta: 'compra * 2', formulaEfectivo: 'compra * 1.5', cotizacionDolar: 40.5, cotizacionActualizada: '2026-12-29T15:00:00Z' },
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
  localStorage.clear()
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    pedidos.push({ url, metodo: init?.method, cuerpo: init?.body && JSON.parse(String(init.body)) })
    return Response.json(respuestas[url.split('?')[0]] ?? {})
  })
})
afterEach(cleanup)

function abrir(pagina: ReactNode, ruta = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={createMemoryRouter([{ path: '*', element: pagina }], { initialEntries: [ruta] })} />
    </QueryClientProvider>,
  )
  return queryClient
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
  await nuevoMovimiento(/Ingreso de mercadería/)
  await elegir(/Almacén de destino/, 'Local')
  await elegir(/Moneda de pago/, 'Dólares')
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
  await nuevoMovimiento(/Venta a un cliente/)
  await elegir(/Almacén de origen/, 'Local')
  await elegir(/Forma de pago/, 'Tarjeta')
  await elegir(/Artículo/, 'C1 - Candado')
  await elegir(/Cliente/, 'Edificio Mar')
  fireEvent.click(screen.getByRole('button', { name: 'Registrar venta' }))

  expect(await enviado('/api/v1/movimientos')).toEqual({
    tipo: 'venta', almacenOrigenId: 1, clienteId: 30, canal: 'mostrador', formaPago: 'tarjeta',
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
  expect(screen.getByDisplayValue('compra * 1,5')).toBeTruthy()
  expect(screen.getByText(/40,50/)).toBeTruthy()
  fireEvent.submit(tarjeta.closest('form')!)
  expect(await enviado('/api/v1/configuracion/precios')).toEqual({ formulaTarjeta: 'compra * 3', formulaEfectivo: 'compra * 1.5' })
})

test('el Panel resalta solo lo que cambia', async () => {
  const URL = '/api/v1/dashboard'
  const antes = respuestas[URL] as { alertasStock: object[] }
  const animado = (texto: string | RegExp) => getComputedStyle(screen.getByText(texto)).animation.includes('resaltar')
  try {
    const queryClient = abrir(<Panel />)
    await screen.findByText(/1\.500,00/)
    for (const texto of [/1\.500,00/, '12', 'Llave']) expect(animado(texto)).toBe(false)

    respuestas[URL] = { ...antes, valorStock: 1800, alertasStock: [...antes.alertasStock, { id: 13, sku: 'P1', nombre: 'Pila', stock: 3, stockMinimo: 4 }] }
    // What useStockUpdates does with each notice
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    await screen.findByText(/1\.800,00/)
    for (const texto of [/1\.800,00/, 'Pila']) expect(animado(texto)).toBe(true)
    for (const texto of ['12', 'Llave']) expect(animado(texto)).toBe(false)
  } finally {
    respuestas[URL] = antes
  }
})

test('el Informe pide las fechas de la dirección', async () => {
  abrir(<Informes />, '/informe?desde=2026-12-01&hasta=2026-12-15')
  expect(await screen.findByText('Candados')).toBeTruthy()
  expect(screen.getByText(/300,00/)).toBeTruthy()
  expect(screen.getByText('Entradas')).toBeTruthy()
  expect(pedidos.map(({ url }) => url)).toContain('/api/v1/informes?desde=2026-12-01&hasta=2026-12-15')
})

test('un catálogo vacío lo dice, sin mostrar un error', async () => {
  vi.stubGlobal('fetch', async () => Response.json([]))
  abrir(<Catalogos />, '/catalogos')
  for (const catalogo of ['Proveedores', 'Clientes']) {
    fireEvent.click(screen.getByRole('tab', { name: catalogo }))
    await screen.findByText(new RegExp(`Todavía no hay ${catalogo.toLowerCase()}`))
    expect(screen.queryByText('No se pudo cargar.')).toBeNull()
  }
})

test('a un proveedor se le agregan varios teléfonos', async () => {
  abrir(<Catalogos />, '/catalogos')
  fireEvent.click(screen.getByRole('tab', { name: 'Proveedores' }))
  fireEvent.click((await screen.findAllByRole('button', { name: /Editar/ }))[0])
  expect((await screen.findByLabelText<HTMLInputElement>('Número')).value).toBe('2908 1234')

  const agregar = screen.getByRole('button', { name: 'Agregar contacto' })
  fireEvent.click(agregar)
  const argentino = screen.getAllByLabelText<HTMLInputElement>('Número')[1]
  fireEvent.paste(argentino, { clipboardData: { getData: () => '+54 9 11 4321-5678' } })
  expect(screen.getAllByLabelText<HTMLInputElement>('País')[1].value).toBe('🇦🇷 Argentina (+54)')

  fireEvent.click(agregar)
  const escrito = screen.getAllByLabelText<HTMLInputElement>('Número')[2]
  fireEvent.change(escrito, { target: { value: '091' } })
  expect(escrito.checkValidity()).toBe(false)
  fireEvent.change(escrito, { target: { value: '91022933' } })
  fireEvent.blur(escrito)
  expect(escrito.value).toBe('091 022 933')
  expect(escrito.checkValidity()).toBe(true)

  // An empty one is not sent
  fireEvent.click(agregar)
  fireEvent.submit(escrito.closest('form')!)
  expect(await enviado('/api/v1/proveedores/20')).toMatchObject({ telefonos: ['+59829081234', '+5491143215678', '+59891022933'] })
})

/** What a list offers. Closed at the end. */
async function opciones(campo: RegExp) {
  const input = await screen.findByRole('combobox', { name: campo })
  fireEvent.mouseDown(input)
  const textos = screen.queryAllByRole('option').map((opcion) => opcion.textContent)
  fireEvent.keyDown(input, { key: 'Escape' })
  return textos
}

test('una venta solo ofrece lo que hay en el almacén, y hasta lo que queda', async () => {
  await nuevoMovimiento(/Venta a un cliente/)
  // Without a warehouse, everything with stock somewhere
  expect(await opciones(/Artículo/)).toEqual(['C1 - Candado', 'I1 - Importado', 'P1 - Pila', 'S1 - Sin precio'])
  await elegir(/Almacén de origen/, 'Local')
  expect(await opciones(/Artículo/)).toEqual(['C1 - Candado'])

  // It exists: it says why it is not there, instead of offering to add it again
  const articulo = screen.getByRole('combobox', { name: /Artículo/ })
  fireEvent.change(articulo, { target: { value: 'importado' } })
  expect(await screen.findByText('No hay stock en Local')).toBeTruthy()
  expect(screen.queryByRole('option')).toBeNull()
  fireEvent.blur(articulo)

  await elegir(/Artículo/, 'C1 - Candado')
  escribir(/Cantidad/, '3')
  expect(screen.getByText('166,00 × 3 = 498,00 pesos')).toBeTruthy()
  expect(screen.queryByText('Quedan 5 en Local')).toBeNull()
  escribir(/Cantidad/, '9')
  expect(screen.getByText('Quedan 5 en Local')).toBeTruthy()
  expect(screen.getByLabelText<HTMLInputElement>(/Cantidad/).value).toBe('5')
})

test('con el producto elegido primero, solo ofrece los almacenes que lo tienen, y se cobra en pesos', async () => {
  await nuevoMovimiento(/Venta a un cliente/)
  await elegir(/Artículo/, 'I1 - Importado')
  expect(await opciones(/Almacén de origen/)).toEqual(['Depósito'])
  await elegir(/Almacén de origen/, 'Depósito')
  // 10,50 x 40,5 = 425,25 each one
  escribir(/Cantidad/, '2')
  expect(screen.getByText(/^10,50 × 2 = 21,00 dólares \(\$\s850,50\)$/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Registrar venta' }))
  expect(await enviado('/api/v1/movimientos')).toMatchObject({ almacenOrigenId: 2, lineas: [{ articuloId: 11, cantidad: 2, precioUnitario: 425.25 }] })
})

test('una entrada y un ajuste ofrecen todos los productos', async () => {
  await nuevoMovimiento(/Ingreso de mercadería/)
  expect(await opciones(/Artículo/)).toHaveLength(5)
  fireEvent.click(screen.getByRole('button', { name: /Corrección por conteo/ }))
  expect(await opciones(/Artículo/)).toHaveLength(5)
})

test('un precio cambiado a mano puede volver al de la fórmula', async () => {
  abrir(<Articulo />, '/inventario/nuevo')
  await waitFor(() => expect(pedidos.map(({ url }) => url)).toContain('/api/v1/configuracion/precios'))
  const efectivo = screen.getByLabelText<HTMLInputElement>(/venta con efectivo/)
  await waitFor(() => {
    escribir(/precio de compra/, '')
    escribir(/precio de compra/, '1.100,50')
    expect(efectivo.value).toBe('1650,75')
  })
  expect(screen.queryByRole('button', { name: /Restablecer precio de la fórmula/ })).toBeNull()

  escribir(/venta con efectivo/, '1700')
  fireEvent.click(screen.getByRole('button', { name: /Restablecer precio de la fórmula/ }))
  expect(efectivo.value).toBe('1650,75')

  await elegir(/Moneda/, 'Dólares')
  expect(screen.getByLabelText(/venta con efectivo \(US\$\)/)).toBeTruthy()
  // 1650,75 x 40,5
  expect(screen.getByText(/66\.855,38/)).toBeTruthy()
})

test('un cliente muestra sus teléfonos y acepta uno pegado sin el evento de pegar', async () => {
  abrir(<Catalogos />, '/catalogos')
  fireEvent.click(screen.getByRole('tab', { name: 'Clientes' }))
  expect((await screen.findByRole('link', { name: /\+598 91 022 933/ })).getAttribute('href')).toBe('tel:+59891022933')

  fireEvent.click(screen.getByRole('button', { name: /Editar/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Agregar contacto' }))
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: 'País' })[1])
  fireEvent.click(await screen.findByRole('option', { name: /Argentina/ }))
  const numero = screen.getAllByLabelText<HTMLInputElement>('Número')[1]
  fireEvent.change(numero, { target: { value: '59892384223' } })
  expect(numero.value).toBe('092 384 223')
  expect(screen.getAllByLabelText<HTMLInputElement>('País')[1].value).toBe('🇺🇾 Uruguay (+598)')

  fireEvent.submit(numero.closest('form')!)
  expect(await enviado('/api/v1/clientes/30')).toMatchObject({ nombre: 'Edificio Mar', telefonos: ['+59891022933', '+59892384223'] })
})

test('una venta con varios productos muestra el total en pesos', async () => {
  await nuevoMovimiento(/Venta a un cliente/)
  const producto = async (indice: number, nombre: string, cantidad: string) => {
    if (indice) fireEvent.click(screen.getByRole('button', { name: 'Agregar producto' }))
    fireEvent.mouseDown(screen.getAllByRole('combobox', { name: /Artículo/ })[indice])
    fireEvent.click(await screen.findByRole('option', { name: nombre }))
    fireEvent.change(screen.getAllByLabelText(/Cantidad/)[indice], { target: { value: cantidad } })
  }
  await elegir(/Almacén de origen/, 'Depósito')
  await producto(0, 'I1 - Importado', '2')
  expect(screen.queryByText(/^Total/)).toBeNull()
  await producto(1, 'P1 - Pila', '3')
  // 2 x 425,25 + 3 x 48
  expect(screen.getByText(/^Total: \$\s994,50$/)).toBeTruthy()
  expect(screen.queryByText(/no tienen precio/)).toBeNull()
  await producto(2, 'S1 - Sin precio', '1')
  expect(screen.getByText(/^Total: \$\s994,50$/)).toBeTruthy()
  expect(screen.getByText(/no tienen precio/)).toBeTruthy()
})

test('al tocar un movimiento se ve su resumen', async () => {
  abrir(<Movimientos />, '/movimientos')
  await screen.findByText(/4 × Candado/)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.click(screen.getByText(/4 × Candado/))
  const resumen = within(await screen.findByRole('dialog', { name: 'Entrada n.º 1' }))
  // Without AM and PM. The hour depends on the time zone of the machine
  expect(resumen.getByText(/^20\/12\/26, \d\d:00$/)).toBeTruthy()
  for (const texto of ['Almacén de destino', 'Local', 'Factura 88', 'Ana', 'Yale']) expect(resumen.getByText(texto)).toBeTruthy()
  expect(resumen.getByText(/^7,50 × 4 = 30,00 dólares \(\$\s1\.200,00\)$/)).toBeTruthy()
  expect(resumen.getByText(/^Total: \$\s1\.200,00$/)).toBeTruthy()
  expect(resumen.getByText(/no tienen precio/)).toBeTruthy()
  fireEvent.click(resumen.getByRole('button', { name: 'Cerrar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

test('el resumen de una venta dice la forma de pago', async () => {
  abrir(<Movimientos />, '/movimientos')
  fireEvent.click(await screen.findByRole('button', { name: 'Ver Venta n.º 2' }))
  const resumen = within(await screen.findByRole('dialog', { name: 'Venta n.º 2' }))
  expect(resumen.getByText('Forma de pago')).toBeTruthy()
  expect(resumen.getByText('Tarjeta')).toBeTruthy()
})

const consulta = () => Object.fromEntries(new URLSearchParams(pedidos.findLast(({ url }) => url.startsWith('/api/v1/movimientos?'))!.url.split('?')[1]))

test('los movimientos se ven desde el último cierre sin nada elegido, y se filtran en todos', async () => {
  const URL = '/api/v1/stock-mensual/cierres'
  try {
    respuestas[URL] = [{ periodo: '2026-12-01', cerrado: '2026-12-20T14:00:30Z' }, { periodo: '2026-11-01' }]
    abrir(<Movimientos />, '/movimientos')
    await screen.findByText('2 movimientos')
    expect(consulta()).toEqual({ desde: '2026-12-20T14:00:30.000Z', pagina: '0' })
    const todos = () => screen.getByRole('button', { name: 'Todos' })
    expect(todos().getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(todos())
    await waitFor(() => expect(consulta()).toEqual({ pagina: '0' }))
    expect(todos().getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))
    expect(within(await screen.findByRole('dialog')).getByLabelText<HTMLInputElement>('Desde').value).toBe('')
    escribir(/^Desde$/, '2026-12-19')
    escribir(/^Hasta$/, '2026-12-19')
    escribir(/Hora desde/, '930')
    fireEvent.blur(screen.getByLabelText(/Hora desde/))
    await elegir('Productos', 'C1 - Candado')
    await elegir('Proveedor', 'Yale')
    await elegir('Usuario', 'Ana')
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(consulta()).toEqual({
      // The last minute of the day is included
      desde: new Date('2026-12-19T09:30').toISOString(), hasta: new Date('2026-12-20T00:00').toISOString(),
      articulo: '10', proveedor: '20', usuario: 'ana@test.local', pagina: '0',
    }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(todos().getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText('Proveedor: Yale')).toBeTruthy()

    // One from before its time was saved: the whole month
    cleanup()
    respuestas[URL] = [{ periodo: '2026-12-01' }]
    abrir(<Movimientos />, '/movimientos')
    await screen.findByText('2 movimientos')
    expect(consulta().desde).toBe(new Date('2026-12-01T00:00').toISOString())
  } finally {
    delete respuestas[URL]
  }
})

test('los artículos archivados siguen en los movimientos y en su filtro, y no se ofrecen al registrar', async () => {
  const URL = '/api/v1/articulos'
  const antes = respuestas[URL] as object[]
  try {
    // Candado has a movement
    respuestas[URL] = antes.map((articulo) => 'id' in articulo && articulo.id === 10 ? { ...articulo, estado: 'inactivo' } : articulo)
    abrir(<Movimientos />, '/movimientos')
    expect(await screen.findByText('4 × Candado')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))
    await elegir('Productos', 'C1 - Candado')
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    await waitFor(() => expect(consulta().articulo).toBe('10'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: 'Registrar movimiento' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Entrada/ }))
    const articulo = await screen.findByRole('combobox', { name: /Artículo/ })
    fireEvent.mouseDown(articulo)
    expect(await screen.findAllByRole('option')).toHaveLength(antes.length - 1)
    // It exists: says so instead of offering to add it again
    fireEvent.change(articulo, { target: { value: 'candado' } })
    expect(await screen.findByText('Ese artículo está archivado')).toBeTruthy()
    expect(screen.queryByRole('option')).toBeNull()
  } finally {
    respuestas[URL] = antes
  }
})

/** The page reaches the end of the list */
let llegarAlFinal: () => void
class ObservadorDePrueba {
  constructor(avisar: (entradas: { isIntersecting: boolean }[]) => void) { llegarAlFinal = () => act(() => avisar([{ isIntersecting: true }])) }
  observe() {}
  disconnect() {}
}

test('al llegar al final se piden más movimientos', async () => {
  vi.stubGlobal('IntersectionObserver', ObservadorDePrueba)
  const URL = '/api/v1/movimientos'
  const antes = respuestas[URL]
  const pagina = (desde: number, cuantos: number) => ({ total: 52, movimientos: Array.from({ length: cuantos }, (_, i) => (
    { id: desde + i, fecha: '2026-12-20T15:00:00Z', tipo: 'venta', almacenOrigenId: 1, lineas: [{ articuloId: 10, cantidad: 1 }] })) })
  try {
    respuestas[URL] = pagina(1, 50)
    abrir(<Movimientos />, '/movimientos')
    await screen.findByText('52 movimientos')
    await screen.findByRole('button', { name: 'Ver Venta n.º 50' })
    respuestas[URL] = pagina(51, 2)
    llegarAlFinal()
    await screen.findByRole('button', { name: 'Ver Venta n.º 52' })
    expect(consulta()).toEqual({ pagina: '1' })
    expect(screen.queryByRole('button', { name: 'Mostrar más' })).toBeNull()
  } finally {
    respuestas[URL] = antes
  }
})

test('una lista larga se muestra por partes, y entera al imprimir', async () => {
  vi.stubGlobal('IntersectionObserver', ObservadorDePrueba)
  const URL = '/api/v1/stock-mensual'
  try {
    respuestas[URL] = Array.from({ length: 120 }, (_, i) => ({ periodo: '2026-12-01', articuloId: i, almacenId: 1, sku: `S${i}`, articulo: 'Candado', almacen: 'Local', cantidad: 1, valor: 1 }))
    abrir(<Cierre />, '/inventario-fisico/2026-12')
    const filas = () => screen.getAllByText(/^S\d+$/).length
    await screen.findByText('S0')
    expect(filas()).toBe(50)
    llegarAlFinal()
    expect(filas()).toBe(100)
    act(() => { window.dispatchEvent(new Event('beforeprint')) })
    expect(filas()).toBe(120)
    act(() => { window.dispatchEvent(new Event('afterprint')) })
    expect(filas()).toBe(100)
    llegarAlFinal()
    expect(filas()).toBe(120)
    expect(screen.queryByRole('button', { name: 'Mostrar más' })).toBeNull()
  } finally {
    delete respuestas[URL]
  }
})

test('eliminar un artículo avisa si se eliminó o si quedó archivado', async () => {
  const avisos: string[] = []
  const dejarDeEscuchar = onToast(({ text }) => avisos.push(text))
  const queryClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const eliminar = async () => {
    const router = createMemoryRouter([{ path: '/inventario/:sku', element: <ArticuloResumen /> }, { path: '*', element: null }], { initialEntries: ['/inventario/C1'] })
    render(<QueryClientProvider client={queryClient()}><RouterProvider router={router} /></QueryClientProvider>)
    await screen.findByRole('heading', { name: 'Candado' })
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar artículo' }))
    const dialogo = within(await screen.findByRole('dialog'))
    expect(pedidos.some(({ metodo }) => metodo === 'DELETE')).toBe(false)
    fireEvent.click(dialogo.getByRole('button', { name: 'Eliminar artículo' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/inventario'))
    expect(pedidos.some(({ url, metodo }) => url === '/api/v1/articulos/10' && metodo === 'DELETE')).toBe(true)
    cleanup()
    pedidos.length = 0
  }
  const normal = globalThis.fetch
  const responder = (respuesta: () => Response) => vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const otra = await normal(url, init)
    return init?.method === 'DELETE' ? respuesta() : otra
  })
  try {
    responder(() => new Response(null, { status: 204 }))
    await eliminar()
    responder(() => Response.json({ id: 10, nombre: 'Candado', estado: 'inactivo' }))
    await eliminar()
    expect(avisos).toEqual(['Artículo eliminado', 'Candado tiene movimientos o cierres registrados. Se archivó en lugar de eliminarse.'])
  } finally {
    dejarDeEscuchar()
  }
})

test('los textos tienen un límite y muestran cuánto se escribió', async () => {
  abrir(<Articulo />, '/inventario/nuevo')
  const nombre = await screen.findByLabelText<HTMLInputElement>(/^Nombre/)
  expect(nombre.maxLength).toBe(250)
  const contador = () => document.getElementById(nombre.getAttribute('aria-describedby')!)!.textContent
  expect(contador()).toBe('0/250')
  escribir(/^Nombre/, 'Candado')
  expect(contador()).toBe('7/250')
})

test('solo un administrador ve cómo cambiar a los usuarios', async () => {
  const URL = '/api/v1/user'
  const usuarios = (admin: boolean) => [
    { publicId: 'a', name: 'Ana', email: 'ana@test.local', google: false, admin }, { publicId: 'b', name: 'Beto', email: 'beto@test.local', google: true, admin: true }]
  localStorage.setItem('session', JSON.stringify({ token: 'x', name: 'Ana', email: 'ana@test.local' }))
  try {
    respuestas[URL] = usuarios(false)
    abrir(<Personal />, '/personal')
    expect(await screen.findByText('Beto')).toBeTruthy()
    expect(screen.queryAllByRole('button')).toEqual([])

    cleanup()
    respuestas[URL] = usuarios(true)
    abrir(<Personal />, '/personal')
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Beto' }))
    // Editing an administrator the notice is there, and it goes away with the type
    expect(screen.getByRole('alert').textContent).toContain('Los administradores pueden agregar')
    await elegir(/Tipo/, 'Personal')
    expect(screen.queryByRole('alert')).toBeNull()
    // Only the name changes without the password
    escribir(/^Contraseña actual/, 'mi clave')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await enviado('/api/v1/user/b')).toEqual({ name: 'Beto', email: 'beto@test.local', admin: false, currentPassword: 'mi clave' })

    cleanup()
    pedidos.length = 0
    abrir(<Personal />, '/personal')
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Beto' }))
    expect(screen.queryByLabelText(/^Contraseña actual/)).toBeNull()
    escribir(/^Nombre/, 'Alberto')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await enviado('/api/v1/user/b')).toEqual({ name: 'Alberto', email: 'beto@test.local', admin: true })
  } finally {
    delete respuestas[URL]
  }
})
