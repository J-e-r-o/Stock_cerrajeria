import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import { IconButton, InputAdornment } from '@mui/material'

/** Eye at the end of a password field. */
export default function PasswordToggle({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return (
    <InputAdornment position="end">
      <IconButton
        onClick={onToggle}
        aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        edge="end"
        sx={{ opacity: 0.7, '&:hover, &:focus-visible': { opacity: 1 } }}
      >
        {show ? <VisibilityOff /> : <Visibility />}
      </IconButton>
    </InputAdornment>
  )
}
