import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import type { ReactNode } from 'react'

export default function ConfirmDialog({ title, action = title, loading = false, onClose, onConfirm, children }: {
  title: string; action?: string; loading?: boolean
  onClose: () => void; onConfirm: () => void; children: ReactNode
}) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{children}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" color="error" loading={loading} onClick={onConfirm}>{action}</Button>
      </DialogActions>
    </Dialog>
  )
}
