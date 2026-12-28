import { Alert, Button } from '@mui/material'
import type { ReactNode } from 'react'

/** Notice for queries that failed, with a button to ask for them again. Nothing if none did. */
export default function LoadError({ queries, children }: {
  queries: { isError: boolean; refetch: () => unknown }[]; children: ReactNode
}) {
  const failed = queries.filter(({ isError }) => isError)
  if (!failed.length) return null
  return (
    <Alert
      severity="error"
      sx={{ mb: 2, alignItems: 'center' }}
      action={<Button color="inherit" onClick={() => failed.forEach(({ refetch }) => refetch())}>Reintentar</Button>}
    >
      {children}
    </Alert>
  )
}
