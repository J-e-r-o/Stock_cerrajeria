import { Stack, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { ajustes, sections } from './sections'

/** Title of the page, from sections.tsx unless it is not in the menu, with its main button */
export default function PageHeader({ title, action }: { title?: string; action?: ReactNode }) {
  const { pathname } = useLocation()
  const page = [...sections, ajustes].find(({ path }) => path === pathname)

  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ gap: 2, alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 3, '& > .MuiButton-text': { alignSelf: { xs: 'flex-start', sm: 'auto' } }, '@media print': { '& > :not(h1)': { display: 'none' } } }}>
      <Typography variant="h4" component="h1">{title ?? page?.label}</Typography>
      {action}
    </Stack>
  )
}
