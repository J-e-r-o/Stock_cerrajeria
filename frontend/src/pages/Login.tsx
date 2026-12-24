import Visibility from '@mui/icons-material/Visibility'
import VisibilityOff from '@mui/icons-material/VisibilityOff'
import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import logo from '../assets/logo.png'
import { getSession, login } from '../auth'

export default function Login() {
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const mutation = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) => login(email, password),
    onSuccess: () => navigate('/', { replace: true }),
  })

  if (getSession()) return <Navigate to="/" replace />

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    mutation.mutate({ email: String(form.get('email')), password: String(form.get('password')) })
  }

  return (
    <Box
      component="main"
      sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', bgcolor: 'primary.main', p: 2 }}
    >
      <Paper component="form" onSubmit={handleSubmit} sx={{ width: '100%', maxWidth: 400, p: { xs: 3, sm: 5 } }}>
        <Stack spacing={3}>
          <Stack spacing={1} sx={{ alignItems: 'center' }}>
            <Box component="img" src={logo} alt="Cerrajería Punta Shopping" sx={{ width: 120, height: 120 }} />
            <Typography variant="overline" color="text.secondary">
              Gestión de stock
            </Typography>
            <Typography variant="h5" component="h1">
              Ingresar
            </Typography>
          </Stack>

          {mutation.isError && <Alert severity="error">{mutation.error.message}</Alert>}

          <TextField
            id="email"
            name="email"
            type="email"
            label="Email"
            autoComplete="username"
            required
            autoFocus
            fullWidth
          />
          <TextField
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            label="Contraseña"
            autoComplete="current-password"
            required
            fullWidth
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button type="submit" variant="contained" size="large" loading={mutation.isPending} fullWidth>
            Ingresar
          </Button>
        </Stack>
      </Paper>
    </Box>
  )
}
