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

  return (
    <Box
      ref={ref}
      sx={[
        // colorScheme: in dark mode the browser paints a white box behind Google's iframe
        // Fixed height: for a moment Google shows its temporary button and the final one below it. Only y: the final one is wider than its space
        { width: '100%', height: 44, overflowY: 'clip', colorScheme: 'light' },
        // Google's own dark button puts the logo in a white square. Inverting the light one keeps the border, and the hue turn gives the logo its colors back
        (theme) => theme.applyStyles('dark', { filter: 'invert(0.9) hue-rotate(180deg) brightness(1.25)' }),
      ]}
    />
  )
}
