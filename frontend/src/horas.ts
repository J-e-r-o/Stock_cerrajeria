/** Hour from 0 to 23 as it may be typed: 9, 930, 17:30, 17.30 -> HH:MM. '' if it is not one. */
export function leerHora(texto: string) {
  const partes = /^(\d{1,2})[:.]?(\d{2})?$/.exec(texto.trim())
  if (!partes || Number(partes[1]) > 23 || Number(partes[2] ?? 0) > 59) return ''
  return `${partes[1].padStart(2, '0')}:${partes[2] ?? '00'}`
}
