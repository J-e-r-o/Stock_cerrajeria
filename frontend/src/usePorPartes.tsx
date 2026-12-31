import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import CargarMas from './CargarMas'

export const POR_PAGINA = 50

/** Of a list that is already loaded, only draws the first rows, and more when scrolling down. `mas` goes under it. */
export function usePorPartes<T>(filas: T[] | undefined) {
  const [cuantas, setCuantas] = useState(POR_PAGINA)
  const [imprimiendo, setImprimiendo] = useState(false)
  // On paper there is no scrolling: all of them. At once, because the browser does not wait to print
  useEffect(() => {
    const antes = () => flushSync(() => setImprimiendo(true))
    const despues = () => setImprimiendo(false)
    window.addEventListener('beforeprint', antes)
    window.addEventListener('afterprint', despues)
    return () => {
      window.removeEventListener('beforeprint', antes)
      window.removeEventListener('afterprint', despues)
    }
  }, [])

  return {
    visibles: imprimiendo ? filas : filas?.slice(0, cuantas),
    mas: !imprimiendo && !!filas && filas.length > cuantas && <CargarMas onMas={() => setCuantas(cuantas + POR_PAGINA)} />,
  }
}
