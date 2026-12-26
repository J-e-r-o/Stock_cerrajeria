import { useColorScheme } from '@mui/material/styles'
import { flushSync } from 'react-dom'

type Mode = 'system' | 'light' | 'dark'

/** Theme chosen on this device. Changing it fades the whole screen where the browser can. */
export function useThemeMode() {
  const { mode = 'system', systemMode, setMode } = useColorScheme()

  function changeMode(next: Mode) {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMode(next)
      return
    }
    // flushSync: the browser takes the picture of the new theme as soon as the callback ends
    document.startViewTransition(() => flushSync(() => setMode(next)))
  }

  return { mode, dark: (mode === 'system' ? systemMode : mode) === 'dark', changeMode }
}
