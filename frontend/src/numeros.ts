/**
 * What a person typed or pasted, as the number the API expects: "1.234,50" -> "1234.50". '' if it is not a number.
 * The comma is the decimal, and a point too unless it separates thousands: "99.50" is 99.50 and "1.500" is 1500.
 */
export function leerNumero(texto: string) {
  // $, US$, U$S, UYU...
  let limpio = texto.replace(/[\s$usdy]/gi, '')
  if (/^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(limpio)) limpio = limpio.replaceAll('.', '')
  // Copied from something in English: 1,234.50
  else if (/^[1-9]\d{0,2}(,\d{3})+\.\d*$|^[1-9]\d{0,2}(,\d{3}){2,}$/.test(limpio)) limpio = limpio.replaceAll(',', '')
  limpio = limpio.replace(',', '.')
  return /^(\d+\.?\d*|\.\d+)$/.test(limpio) ? limpio.replace(/\.$/, '') : ''
}

export const conComa = (numero: string | number) => String(numero).replace('.', ',')
