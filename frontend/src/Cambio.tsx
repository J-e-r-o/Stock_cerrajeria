import { Box } from '@mui/material'
import { useState } from 'react'

/** A value that is highlighted each time it changes, but not when the page loads. `nuevo`: also the first time. */
export default function Cambio({ children, nuevo = false }: { children: string | number; nuevo?: boolean }) {
  const [anterior, setAnterior] = useState(children)
  const [cambios, setCambios] = useState(nuevo ? 1 : 0)
  if (children !== anterior) {
    setAnterior(children)
    setCambios(cambios + 1)
  }
  return (
    // The key restarts the animation
    <Box component="span" key={cambios} sx={cambios ? {
      display: 'inline-block',
      borderRadius: 1,
      '@keyframes resaltar': { from: { backgroundColor: 'rgba(237, 108, 2, 0.45)' } },
      '@keyframes saltar': { '40%': { transform: 'scale(1.2)' } },
      animation: 'resaltar 1200ms ease-out, saltar 300ms ease-out',
      '@media (prefers-reduced-motion: reduce)': { animation: 'resaltar 1200ms ease-out' },
    } : undefined}>
      {children}
    </Box>
  )
}
