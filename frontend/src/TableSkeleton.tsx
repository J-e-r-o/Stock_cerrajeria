import { Box, Skeleton, TableCell, TableRow } from '@mui/material'

/** Placeholder rows for a TableBody. `height` is the tallest thing in the real row, so nothing moves when the data arrives. */
export default function TableSkeleton({ columns, height = 20, rows = 5 }: { columns: number; height?: number; rows?: number }) {
  return Array.from({ length: rows }, (_, row) => (
    <TableRow key={row} {...(row === 0 ? { 'aria-busy': true, 'aria-label': 'Cargando' } : { 'aria-hidden': true })}>
      {Array.from({ length: columns }, (_, column) => (
        <TableCell key={column} data-label="">
          <Box sx={{ height, width: '100%', display: 'flex', alignItems: 'center' }}><Skeleton width="70%" /></Box>
        </TableCell>
      ))}
    </TableRow>
  ))
}
