import { Button } from '@mui/material'
import { useEffect, useRef } from 'react'

/** Under a list with more to show: asks for it by itself when the scroll gets near. Pressing it does the same. */
export default function CargarMas({ onMas, cargando = false, fallo = false }: {
  onMas: () => void; cargando?: boolean
  /** It could not load: it waits to be pressed, instead of asking again and again */
  fallo?: boolean
}) {
  const boton = useRef<HTMLButtonElement>(null)
  // In every render: after adding rows it can still be in view, and that alone gives no new notice
  useEffect(() => {
    if (cargando || fallo) return
    const observer = new IntersectionObserver(([{ isIntersecting }]) => { if (isIntersecting) onMas() }, { rootMargin: '600px' })
    observer.observe(boton.current!)
    return () => observer.disconnect()
  })
  return <Button ref={boton} fullWidth loading={cargando} onClick={onMas} sx={{ mt: 1, displayPrint: 'none' }}>Mostrar más</Button>
}
