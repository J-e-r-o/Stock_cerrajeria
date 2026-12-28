import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import { Box, IconButton } from '@mui/material'
import { Outlet } from 'react-router'
import background from './assets/background.avif'
import { navySurface } from './theme'
import { useThemeMode } from './useThemeMode'

/** Stays on screen between login, forgot and reset: only the card changes */
export default function AuthLayout() {
  const { dark, changeMode } = useThemeMode()

  return (
    <Box
      component="main"
      sx={[{ position: 'relative', isolation: 'isolate', minHeight: '100dvh', display: 'grid', placeItems: 'center', p: 2 }, navySurface]}
    >
      {/* Luminosity: the photo gives light and shadow, and the blue behind it (one per theme) gives the color */}
      <Box
        component="img"
        src={background}
        alt=""
        sx={[
          {
            position: 'absolute', inset: 0, zIndex: -1, width: '100%', height: '100%', objectFit: 'cover',
            mixBlendMode: 'luminosity', opacity: 0.45,
          },
          (theme) => theme.applyStyles('dark', { opacity: 0.25 }),
        ]}
      />
      <IconButton
        size="large"
        aria-label={dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
        onClick={() => changeMode(dark ? 'light' : 'dark')}
        sx={{ position: 'absolute', top: 16, right: 16, color: 'inherit' }}
      >
        {dark ? <LightModeOutlined /> : <DarkModeOutlined />}
      </IconButton>
      <Outlet />
    </Box>
  )
}
