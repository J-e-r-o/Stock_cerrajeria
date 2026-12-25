import { useQuery } from '@tanstack/react-query'
import { api } from './api'

function loadScript() {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.onload = () => resolve()
    script.onerror = () => { script.remove(); reject(new Error('No se pudo cargar Google')) }
    document.head.append(script)
  })
}

/** Client id, once the Google script is ready. Empty when Google is not configured or cannot be reached. */
export function useGoogle() {
  const { data } = useQuery({
    queryKey: ['google'],
    queryFn: async () => {
      const { clientId } = await api<{ clientId: string }>('/api/v1/auth/google')
      if (clientId) await loadScript()
      return clientId
    },
    staleTime: Infinity,
    gcTime: Infinity,
  })
  return data ?? ''
}
