import { TextField, type TextFieldProps } from '@mui/material'
import { useState } from 'react'
import { conComa, leerNumero } from './numeros'

/**
 * Number written the way it is here, with a comma. value, onChange and the form (with a name) use a point, as the API does.
 * Without value, it keeps its own. The whole ones are native fields, with their arrows.
 */
export default function CampoNumero({ value, defaultValue = '', onChange, name, decimales = 2, min = 0, max, error, helperText, ...props }:
  Omit<TextFieldProps, 'value' | 'defaultValue' | 'onChange' | 'type' | 'slotProps'> & {
    value?: string | number
    defaultValue?: string | number
    onChange?: (valor: string) => void
    decimales?: number
    min?: number
    max?: number
  }) {
  const [propio, setPropio] = useState(String(defaultValue))
  const [texto, setTexto] = useState('')
  const actual = String(value ?? propio)
  const cambiar = (nuevo: string) => { setPropio(nuevo); onChange?.(nuevo) }

  if (!decimales) return (
    <TextField {...props} name={name} type="number" value={actual} error={error} helperText={helperText}
      onChange={(event) => cambiar(event.target.value)}
      onPaste={(event) => {
        const pegado = leerNumero(event.clipboardData.getData('text'))
        if (!pegado) return
        event.preventDefault()
        cambiar(pegado)
      }}
      slotProps={{ htmlInput: { min, max } }} />
  )

  // As it was typed, until something else changes the value
  const mostrado = leerNumero(texto) === actual ? texto : conComa(actual)
  const leido = leerNumero(mostrado)
  const problema = !mostrado ? ''
    : !leido ? 'Ingrese un número, como 1500 o 99,50.'
      : Number(leido) < min ? `Debe ser ${conComa(min)} o más.`
        : max !== undefined && Number(leido) > max ? `Debe ser ${conComa(max)} o menos.`
          : (leido.split('.')[1] ?? '').length > decimales ? `Puede tener hasta ${decimales} decimales.` : ''

  return (
    <>
      <TextField {...props} value={mostrado} error={error || !!problema} helperText={problema || helperText}
        onChange={(event) => { setTexto(event.target.value); cambiar(leerNumero(event.target.value)) }}
        onBlur={() => { if (leido) setTexto(conComa(leido)) }}
        inputRef={(input: HTMLInputElement | null) => input?.setCustomValidity(problema)}
        slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
      {name && <input type="hidden" name={name} value={actual} />}
    </>
  )
}
