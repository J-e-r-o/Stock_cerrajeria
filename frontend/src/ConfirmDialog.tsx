import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { memo, type ReactNode } from 'react'

type Props = {
  title: string; action?: string; loading?: boolean
  onClose: () => void; onConfirm: () => void; children: ReactNode
}

/** open instead of mounting it only when needed: that way it can fade out */
export default function ConfirmDialog({ open, ...props }: Props & { open: boolean }) {
  return (
    // While it fades out, a second click must not confirm again
    <Dialog open={open} onClose={props.onClose} fullWidth maxWidth="xs" sx={{ pointerEvents: open ? undefined : 'none' }}>
      <Contenido open={open} {...props} />
    </Dialog>
  )
}

// While closing it keeps what it said: by then the caller no longer has the name of what was deleted
const Contenido = memo(function Contenido({ title, action = title, loading = false, onClose, onConfirm, children }: Props & { open: boolean }) {
  return (
    <>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{children}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" color="error" loading={loading} onClick={onConfirm}>{action}</Button>
      </DialogActions>
    </>
  )
}, (_, { open }) => !open)
