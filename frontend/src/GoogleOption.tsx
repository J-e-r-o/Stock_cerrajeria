import { Collapse, Divider, Stack } from '@mui/material'
import { useState } from 'react'
import GoogleButton from './GoogleButton'
import { useGoogle } from './useGoogle'

/** Google as the other way to enter, below a form. Nothing when it is not configured. */
export default function GoogleOption({ onCredential }: { onCredential: (credential: string) => void }) {
  const clientId = useGoogle()
  // Coming back from /olvide it is already there, and appears together with the card
  const [late] = useState(!clientId)

  return (
    // Google arrives late: the card grows smoothly instead of jumping
    <Collapse in={!!clientId} sx={{ '@media (prefers-reduced-motion: reduce)': { transition: 'none !important' } }}>
      {clientId && (
        <Stack spacing={3} sx={{ pt: 3, ...(late && { animation: 'aparecer 300ms ease-out 150ms backwards' }) }}>
          <Divider>o</Divider>
          <GoogleButton clientId={clientId} onCredential={onCredential} />
        </Stack>
      )}
    </Collapse>
  )
}
