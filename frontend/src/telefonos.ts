// max: the smaller ones only check the length, and then a pasted number can pass for one of another country
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode, type PhoneNumber } from 'libphonenumber-js/max'

export type Telefono = { pais: CountryCode; texto: string }

const nombres = new Intl.DisplayNames('es', { type: 'region' })
// The flag emoji is the code of the country, in another alphabet
const bandera = (pais: string) => String.fromCodePoint(...[...pais].map((letra) => letra.charCodeAt(0) + 0x1F1A5))

export const PAISES = getCountries()
  .map((pais) => ({ pais, label: `${bandera(pais)} ${nombres.of(pais)} (+${getCountryCallingCode(pais)})` }))
  .sort((a, b) => a.label.slice(5).localeCompare(b.label.slice(5), 'es'))

// The numbers of no single country (+1 800...) keep the prefix in the text
const conFormato = (numero: PhoneNumber, pais: CountryCode): Telefono => numero.country
  ? { pais: numero.country, texto: numero.formatNational() }
  : { pais, texto: numero.formatInternational() }

/** As it is saved: +59891022933. undefined if it cannot be a phone number. */
export function aGuardar({ pais, texto }: Telefono) {
  const numero = parsePhoneNumberFromString(texto, pais)
  return numero?.isPossible() ? numero.number : undefined
}

/** To read: +598 91 022 933 */
export const legible = (telefono: string) => parsePhoneNumberFromString(telefono)?.formatInternational() ?? telefono

/** With the format of its country, that changes if the number has the prefix of another one. The same if it is not a valid number.
 * Without the +, the prefix counts only in parentheses: a number with a mistake could look like one of another country. */
export function ordenar(telefono: Telefono): Telefono {
  const numero = parsePhoneNumberFromString(telefono.texto, telefono.pais)
  if (numero?.isValid()) return conFormato(numero, telefono.pais)
  return (telefono.texto.trim().startsWith('(') && pegar(telefono.texto, telefono.pais)) || telefono
}

/** A pasted number can also have the prefix without the +, as in (598) 91022933. undefined if it is not a valid number. */
export function pegar(texto: string, pais: CountryCode) {
  const numero = [texto, `+${texto.replace(/\D/g, '')}`]
    .map((opcion) => parsePhoneNumberFromString(opcion, pais))
    .find((opcion) => opcion?.isValid())
  return numero && conFormato(numero, pais)
}
