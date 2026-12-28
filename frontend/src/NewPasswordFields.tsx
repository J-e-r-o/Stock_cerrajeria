import { TextField } from '@mui/material'
import { useState } from 'react'
import PasswordToggle from './PasswordToggle'

// The API checks the length again (NewPassword.java), and also that it is not a common one or the name of the user
/** Submits as "password" and "repeat"; the browser blocks the form until they match. */
export default function NewPasswordFields() {
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [show, setShow] = useState(false)
  const [showRepeat, setShowRepeat] = useState(false)
  const mismatch = repeat !== '' && password !== repeat

  return (
    <>
      <TextField
        name="password"
        label="Contraseña nueva"
        type={show ? 'text' : 'password'}
        required
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        helperText="Al menos 15 caracteres"
        slotProps={{
          htmlInput: { pattern: '(?=.*\\S).{15,}', title: 'Al menos 15 caracteres' },
          input: { endAdornment: <PasswordToggle show={show} onToggle={() => setShow((v) => !v)} /> },
        }}
      />
      <TextField
        name="repeat"
        label="Repetir contraseña nueva"
        type={showRepeat ? 'text' : 'password'}
        required
        autoComplete="new-password"
        value={repeat}
        onChange={(e) => setRepeat(e.target.value)}
        inputRef={(input: HTMLInputElement | null) => input?.setCustomValidity(mismatch ? 'Las contraseñas no coinciden' : '')}
        error={mismatch}
        slotProps={{ input: { endAdornment: <PasswordToggle show={showRepeat} onToggle={() => setShowRepeat((v) => !v)} /> } }}
        helperText={mismatch && 'Las contraseñas no coinciden'}
      />
    </>
  )
}
