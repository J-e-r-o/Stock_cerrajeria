import { Box, Fade, Portal } from '@mui/material'
import logo from './assets/logo.png'
import { navySurface } from './theme'

/** Full screen logo. The background covers at once, and the logo waits a moment so quick loads do not flash it. */
export default function Splash({ open }: { open: boolean }) {
  return (
    <Portal>
      <Fade in={open} appear={false} timeout={300} unmountOnExit>
        <Box
          role="status"
          aria-label="Cargando"
          sx={[{ position: 'fixed', inset: 0, zIndex: 'modal', display: 'grid', placeItems: 'center' }, navySurface]}
        >
          <Box sx={{ animation: 'aparecer 200ms ease-out 250ms backwards' }}>
            <Box
              component="img"
              src={logo}
              alt=""
              sx={{
                display: 'block', width: 220, height: 220,
                '@keyframes latir': { to: { opacity: 0.35 } },
                animation: 'latir 800ms ease-in-out infinite alternate',
                '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
              }}
            />
          </Box>
        </Box>
      </Fade>
    </Portal>
  )
}
