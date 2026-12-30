import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Articulo from './Articulo'
import Catalogos from './Catalogos'
import Informes from './Informes'
import Movimientos from './Movimientos'
import Panel from './Panel'

const respuestas: Record<string, unknown> = {
  '/api/v1/movimientos': [{
    id: 1, fecha: '2026-12-20T15:00:00Z', tipo: 'entrada', almacenDestinoId: 1, cotizacionDolar: 40, usuarioNombre: 'Ana', descripcion: 'Factura 88',
    lineas: [{ articuloId: 10, proveedorId: 20, cantidad: 4, precioUnitario: 300, precioDolares: 7.5 }, { articuloId: 13, cantidad: 3 }],
  }, {
    id: 2, fecha: '2026-12-19T15:00:00Z', tipo: 'venta', almacenOrigenId: 1, formaPago: 'tarjeta', lineas: [{ articuloId: 11, cantidad: 1, precioUnitario: 425.25 }],
  }],
  '/api/v1/almacenes': [{ id: 1, nombre: 'Local' }, { id: 2, nombre: 'Depósito' }],
  '/api/v1/articulos': [{ id: 10, sku: 'C1', nombre: 'Candado', estado: 'activo', precioVentaEfectivo: 166, precioVentaTarjeta: 220, moneda: 'pesos' },
    { id: 11, sku: 'I1', nombre: 'Importado', estado: 'activo', precioVentaEfectivo: 10.5, moneda: 'dolares' },
    { id: 13, sku: 'P1', nombre: 'Pila', estado: 'activo', precioVentaEfectivo: 48, moneda: 'pesos' },
    { id: 14, sku: 'S1', nombre: 'Sin precio', estado: 'activo', moneda: 'pesos' },
    { id: 12, sku: 'N1', nombre: 'Agotado', estado: 'activo', moneda: 'pesos' },
  ],
  '/api/v1/articulos/10/proveedores': [{ proveedorId: 20 }],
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

test('los movimientos se ven desde el último cierre y se filtran', async () => {
  const URL = '/api/v1/stock-mensual/cierres'
  try {
    // Between both movements
    respuestas[URL] = [{ periodo: '2026-12-01', cerrado: '2026-12-20T14:00:30Z' }, { periodo: '2026-11-01' }]
    abrir(<Movimientos />, '/movimientos')
    await screen.findByText('1 movimiento')
    expect(screen.getByText(/4 × Candado/)).toBeTruthy()
    const abrirFiltro = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))
      return within(await screen.findByRole('dialog'))
    }
    const aplicar = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }

    // Other fields keep the moment of the closing
    expect((await abrirFiltro()).getByLabelText<HTMLInputElement>('Desde').value).toBe('2026-12-20')
    await elegir('Tipo', 'Venta')
    await aplicar()
    expect(screen.getByText('Ningún movimiento coincide con el filtro.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Desde el último cierre' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    expect(screen.getByText('2 movimientos')).toBeTruthy()

    await abrirFiltro()
    await elegir('Productos', 'C1 - Candado')
    await elegir('Proveedor', 'Yale')
    await elegir('Almacén', 'Local')
    await elegir('Usuario', 'Ana')
    await aplicar()
    expect(screen.getByText('1 movimiento')).toBeTruthy()
    expect(screen.getByText(/4 × Candado/)).toBeTruthy()
    expect(screen.getByText('Proveedor: Yale')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))
    await abrirFiltro()
    escribir(/^Desde$/, '2026-12-19')
    escribir(/^Hasta$/, '2026-12-19')
    await elegir('Forma de pago', 'Tarjeta')
    await aplicar()
    expect(screen.getByText(/1 × Importado/)).toBeTruthy()
    expect(screen.queryByText(/4 × Candado/)).toBeNull()

    await abrirFiltro()
    escribir(/Hora desde/, '2359')
    fireEvent.blur(screen.getByLabelText(/Hora desde/))
    expect(screen.getByLabelText<HTMLInputElement>(/Hora desde/).value).toBe('23:59')
    await aplicar()
    expect(screen.getByText('Ningún movimiento coincide con el filtro.')).toBeTruthy()
    // Taking away its chip
    fireEvent.keyDown(screen.getByText(/^Desde: /).parentElement!, { key: 'Delete' })
    fireEvent.keyUp(screen.getByText(/^Desde: /).parentElement!, { key: 'Delete' })
    expect(screen.getByText('1 movimiento')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Desde el último cierre' }))
    expect(screen.getByText('1 movimiento')).toBeTruthy()
    expect(screen.getByText(/4 × Candado/)).toBeTruthy()

    // One from before its time was saved: the whole month
    cleanup()
    respuestas[URL] = [{ periodo: '2026-12-01' }]
    abrir(<Movimientos />, '/movimientos')
    expect(await screen.findByText('2 movimientos')).toBeTruthy()
  } finally {
    delete respuestas[URL]
  }
})
