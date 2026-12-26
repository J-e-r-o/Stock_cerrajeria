import { Box, Paper, Stack, Typography } from '@mui/material'
import type { FormEvent, ReactNode } from 'react'
import logo from './assets/logo.png'

export default function AuthCard({ title, onSubmit, children }: {
  title: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void; children: ReactNode
}) {
  return (
    <Paper
      component="form"
      onSubmit={onSubmit}
      sx={{ width: '100%', maxWidth: 400, p: { xs: 3, sm: 5 }, animation: 'aparecer 300ms ease-out' }}
    >
      <Stack spacing={3}>
        <Stack spacing={1} sx={{ alignItems: 'center' }}>
          <Box component="img" src={logo} alt="Cerrajería Punta Shopping" sx={{ width: 120, height: 120 }} />
          <Typography variant="overline" color="textSecondary">
            Gestión de stock
          </Typography>
          <Typography variant="h5" component="h1">
            {title}
          </Typography>
        </Stack>
        {children}
      </Stack>
    </Paper>
  )
}
