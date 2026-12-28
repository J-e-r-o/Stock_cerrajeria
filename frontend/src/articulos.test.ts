import { expect, test } from 'vitest'
import { calcularFormula, sigueFormula } from './articulos'

test('calcula como la API', () => {
  expect(calcularFormula('precioCompra * 1.22 * 1.66 * 1.1', 100)).toBe(222.77)
  expect(calcularFormula('Compra + 10 * 2', 5)).toBe(25)
  expect(calcularFormula('(compra + 10) * 2', 5)).toBe(30)
  expect(calcularFormula('compra - 1 - 1', 5)).toBe(3)
  expect(calcularFormula('compra / 2 / 5', 100)).toBe(10)
  expect(calcularFormula('-(-compra) * .5', 10)).toBe(5)
})

test('una fórmula inválida no da precio', () => {
  for (const formula of ['', 'compra *', '(compra', 'compra)', 'compra compra', '1.2.3', 'compra / 0', 'compra - 10', 'alert(1)', 'compra ** 2']) {
    expect(calcularFormula(formula, 5), formula).toBeNull()
  }
})

test('distingue los precios puestos a mano', () => {
  expect(sigueFormula('', 166)).toBe(true)
  expect(sigueFormula(166.01, 166)).toBe(true)
  expect(sigueFormula(166.02, 166)).toBe(false)
  expect(sigueFormula(166, null)).toBe(false)
})
