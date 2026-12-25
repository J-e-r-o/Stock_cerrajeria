import { Box } from '@mui/material'
import { useEffect, useRef } from 'react'

type GoogleId = {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void
  renderButton: (parent: HTMLElement, options: object) => void
}
const googleId = () => (window as unknown as { google: { accounts: { id: GoogleId } } }).google.accounts.id

/** Google only allows its own button. onCredential must be stable: a new one draws the button again. */
export default function GoogleButton({ clientId, onCredential }: {
  clientId: string; onCredential: (credential: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parent = ref.current!
    googleId().initialize({ client_id: clientId, callback: ({ credential }) => onCredential(credential) })
    googleId().renderButton(parent, {
      theme: 'outline', size: 'large', text: 'continue_with', locale: 'es',
      // Google accepts from 200 to 400
      width: Math.min(400, Math.max(200, parent.offsetWidth)),
    })
  }, [clientId, onCredential])

  return <Box ref={ref} sx={{ width: '100%', minHeight: 44 }} />
}
