import { getExampleNumber } from 'libphonenumber-js/max'
import ejemplos from 'libphonenumber-js/mobile/examples'
import { expect, test } from 'vitest'
import { aGuardar, legible, ordenar, PAISES, pegar } from './telefonos'

test('un número pegado elige el país y toma su formato', () => {
  const uruguay = { pais: 'UY', texto: '091 022 933' }
  for (const texto of ['(598) 91022933', '+59891022933', '59891022933', '+598 91 022 933', '0059891022933']) {
    expect(pegar(texto, 'UY'), texto).toEqual(uruguay)
  }
  for (const pais of ['AR', 'BR', 'US'] as const) expect(pegar('(598) 91022933', pais), pais).toEqual(uruguay)
  expect(pegar('91022933', 'UY')).toEqual(uruguay)
  // 351 is also the prefix of Portugal
  expect(pegar('(351) 512-3456', 'AR')?.pais).toBe('AR')
  expect(pegar('Marta', 'UY')).toBeUndefined()
})

test('lo escrito a mano solo cambia de país con el + o el prefijo entre paréntesis', () => {
  expect(ordenar({ pais: 'UY', texto: '+59891022933' })).toEqual({ pais: 'UY', texto: '091 022 933' })
  expect(ordenar({ pais: 'UY', texto: '+5491143215678' }).pais).toBe('AR')
  expect(ordenar({ pais: 'AR', texto: '(598) 91022933' })).toEqual({ pais: 'UY', texto: '091 022 933' })
  expect(ordenar({ pais: 'AR', texto: '59891022933' }).pais).toBe('AR')
  expect(ordenar({ pais: 'UY', texto: '2908123' })).toEqual({ pais: 'UY', texto: '2908123' })
})

test('en las tablas se lee con el prefijo', () => {
  expect(legible('+59891022933')).toBe('+598 91 022 933')
})

test('se guarda con el prefijo, y lo que no es un teléfono no', () => {
  expect(aGuardar({ pais: 'UY', texto: '091 022 933' })).toBe('+59891022933')
  for (const texto of ['', 'Marta', '091']) expect(aGuardar({ pais: 'UY', texto }), texto).toBeUndefined()
})

test('están todos los países, y cada formato vuelve al mismo número', () => {
  expect(PAISES.find(({ pais }) => pais === 'UY')?.label).toBe('🇺🇾 Uruguay (+598)')
  expect(PAISES.length).toBeGreaterThan(200)
  for (const { pais } of PAISES) {
    const numero = getExampleNumber(pais, ejemplos)?.number
    if (numero) expect(aGuardar(ordenar({ pais, texto: numero })), pais).toBe(numero)
  }
})
