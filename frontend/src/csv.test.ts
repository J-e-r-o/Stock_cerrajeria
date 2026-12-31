import { expect, test } from 'vitest'
import { celda } from './csv'

test('un texto que parece una fórmula queda como texto', () => {
  for (const [texto, esperado] of [
    ['=1+1', `"'=1+1"`], ['+1', `"'+1"`], ['-1', `"'-1"`], ['@SUM(A1)', `"'@SUM(A1)"`], [' =1', `"' =1"`],
    ['=HYPERLINK("http://x")', `"'=HYPERLINK(""http://x"")"`],
    ['Llave;=1+1', `"Llave;'=1+1"`], ['Llave;"=1+1"', `"Llave;'""=1+1"""`], ['Llave\n=1', `"Llave\n'=1"`],
  ]) expect(celda(texto), texto).toBe(esperado)
})

test('lo demás no cambia', () => {
  for (const texto of ['Candado Yale 40mm', 'Llave 5-10', 'A=B', 'Uno; dos', '2024-01-01', '']) expect(celda(texto), texto).toBe(`"${texto}"`)
  expect(celda('Cerradura 1/2"')).toBe('"Cerradura 1/2"""')
  expect(celda(-5)).toBe('"-5"')
})
