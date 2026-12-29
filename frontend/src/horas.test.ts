import { expect, test } from 'vitest'
import { leerHora } from './horas'

test('entiende las horas de 0 a 23 y no adivina las demás', () => {
  for (const [texto, hora] of [['9', '09:00'], ['930', '09:30'], ['1730', '17:30'], ['17:30', '17:30'], ['7.05', '07:05'], [' 0:00 ', '00:00'], ['23:59', '23:59']]) {
    expect(leerHora(texto), texto).toBe(hora)
  }
  for (const texto of ['', '24', '2400', '12:60', '9:5', '5 pm', '12:30:00', 'abc']) expect(leerHora(texto), texto).toBe('')
})
