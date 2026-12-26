import { Box, Skeleton, Typography } from '@mui/material'

/** Placeholder for the lists of name, amount and bar */
export default function BarsSkeleton() {
  return Array.from({ length: 5 }, (_, index) => (
    <Box key={index} aria-hidden>
      <Typography variant="body2"><Skeleton width="50%" /></Typography>
      <Skeleton variant="rectangular" height={4} sx={{ mt: 0.5 }} />
    </Box>
  ))
}
