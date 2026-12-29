import { expect, test } from 'vitest'
import { conComa, leerNumero } from './numeros'

test('entiende los números como se escriben acá', () => {
  for (const [texto, numero] of [
    ['100,20', '100.20'], ['100.20', '100.20'], ['1.234,50', '1234.50'], ['1,234.50', '1234.50'], ['1.500', '1500'],
    ['1.234.567', '1234567'], ['1,234,567', '1234567'], ['0.125', '0.125'], ['1,234', '1.234'], ['100,', '100'], ['0', '0'],
    ['$ 1.234,50', '1234.50'], ['U$S 99,9', '99.9'], [' 1 500,5 ', '1500.5'],
  ]) expect(leerNumero(texto), texto).toBe(numero)
})

test('lo que no es un número queda vacío, no se adivina', () => {
  for (const texto of ['', ',', 'abc', '-5', '1,2,3', '1.2.3', '100 a 200', '1e5', '12.34,5']) expect(leerNumero(texto), texto).toBe('')
})

test('se muestra con coma', () => {
  expect(conComa(222.77)).toBe('222,77')
  expect(conComa('100.20')).toBe('100,20')
  expect(conComa('')).toBe('')
})
