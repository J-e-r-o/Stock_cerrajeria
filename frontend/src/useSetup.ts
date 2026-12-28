import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export const SETUP_KEY = ['setup']

/** True when the system has no users yet: the first one is created in /configurar. Undefined until it is known. */
export function useSetup() {
  const { data } = useQuery({
    queryKey: SETUP_KEY,
    queryFn: () => api<{ required: boolean }>('/api/v1/auth/setup'),
  })
  return data?.required
}
