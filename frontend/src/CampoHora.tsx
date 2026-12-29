import { TextField, type TextFieldProps } from '@mui/material'
import { useState } from 'react'
import { leerHora } from './horas'

/** Hour without AM and PM: the native field shows them or not depending on the language of the browser. value is HH:MM or ''. */
export default function CampoHora({ value, onChange, ...props }: Omit<TextFieldProps, 'value' | 'onChange'> & {
  value: string; onChange: (hora: string) => void
}) {
  // What is being typed, until leaving the field
  const [texto, setTexto] = useState<string>()
  const invalida = !!texto?.trim() && !leerHora(texto)

  function terminar() {
    if (texto === undefined || invalida) return
    setTexto(undefined)
    if (leerHora(texto) !== value) onChange(leerHora(texto))
  }

  return (
    <TextField {...props} inputRef={(input: HTMLInputElement | null) => input?.setCustomValidity(invalida ? 'De 00:00 a 23:59' : '')}
      value={texto ?? value} error={invalida} helperText={invalida ? 'De 00:00 a 23:59' : undefined}
      onChange={(event) => setTexto(event.target.value)} onBlur={terminar}
      onKeyDown={(event) => { if (event.key === 'Enter') terminar() }}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { inputMode: 'numeric', autoComplete: 'off' } }} />
  )
}
