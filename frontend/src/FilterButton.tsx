import FilterList from '@mui/icons-material/FilterList'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material'
import { useState, type ReactNode } from 'react'

/**
 * Opens the filters (children) in a window. They apply as they change, so closing it is enough.
 * restore sets the filters to the values of its own render: the one kept is from when the window opened.
 */
export default function FilterButton({ count = 0, onClear, restore, children }: { count?: number; onClear?: () => void; restore: () => void; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [cancel, setCancel] = useState(() => restore)

  return (
    <>
      <Button variant="outlined" startIcon={<FilterList />} onClick={() => { setCancel(() => restore); setOpen(true) }} sx={{ flexShrink: 0 }}>
        Filtrar{count > 0 && ` (${count})`}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Filtrar</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {children}
            {onClear && <Button disabled={!count} onClick={onClear}>Borrar filtros</Button>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { cancel(); setOpen(false) }}>Cancelar</Button>
          <Button variant="contained" onClick={() => setOpen(false)}>Ver resultados</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
