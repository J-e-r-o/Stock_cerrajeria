import { Box, TextField, type TextFieldProps } from '@mui/material'
import { useState } from 'react'

/** Most that a text can have. The database accepts 255 */
export const LIMITE = 250

/** Text field that stops at its limit and shows below how much was written: 12/250 */
export default function CampoTexto({ limite = LIMITE, helperText, onChange, slotProps, ...props }: TextFieldProps & { limite?: number }) {
  // For the ones without value, that the form reads
  const [propio, setPropio] = useState(String(props.defaultValue ?? '').length)
  const largo = props.value === undefined ? propio : String(props.value).length

  return (
    <TextField
      {...props}
      onChange={(event) => { setPropio(event.target.value.length); onChange?.(event) }}
      slotProps={{ ...slotProps, htmlInput: { ...slotProps?.htmlInput, maxLength: limite } }}
      helperText={(
        <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
          <span>{helperText}</span>
          <Box component="span" sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{largo}/{limite}</Box>
        </Box>
      )}
    />
  )
}
