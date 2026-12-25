import { TextField } from '@mui/material'
import { useState } from 'react'

/** Submits as "password" and "repeat"; the browser blocks the form until they match. */
export default function NewPasswordFields() {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const mismatch = repeat !== '' && password !== repeat

  return (
    <>
      <TextField
        name="password"
        label="Contraseña nueva"
        type="password"
        required
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        // The API rejects or ignores blank passwords
        slotProps={{ htmlInput: { pattern: '.*\\S.*', title: 'No puede tener solo espacios' } }}
      />
      <TextField
        name="repeat"
        label="Repetir contraseña nueva"
        type="password"
        required
        autoComplete="new-password"
        value={repeat}
        onChange={(e) => setRepeat(e.target.value)}
        inputRef={(input: HTMLInputElement | null) => input?.setCustomValidity(mismatch ? 'Las contraseñas no coinciden' : '')}
        error={mismatch}
        helperText={mismatch && 'Las contraseñas no coinciden'}
      />
    </>
  )
}
