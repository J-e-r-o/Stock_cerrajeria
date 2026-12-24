import { Paper, Typography } from '@mui/material'

export default function Section({ title }: { title: string }) {
  return (
    <>
      <Typography variant="h4" component="h1" sx={{ mb: 3 }}>
        {title}
      </Typography>
      <Paper variant="outlined" sx={{ p: 6, textAlign: 'center' }}>
        <Typography color="text.secondary">Esta sección todavía no está disponible.</Typography>
      </Paper>
    </>
  )
}
