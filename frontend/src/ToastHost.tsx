import { Alert, Button, IconButton, Portal, Snackbar } from '@mui/material'
import Close from '@mui/icons-material/Close'
import { useEffect, useState } from 'react'
import { onToast, type ToastMessage } from './toast'

export default function ToastHost() {
  const [message, setMessage] = useState<ToastMessage & { id: number }>()
  const [open, setOpen] = useState(false)

  useEffect(() => onToast((next) => {
    setMessage((previous) => ({ ...next, id: (previous?.id ?? 0) + 1 }))
    setOpen(true)
  }), [])

  if (!message) return null
  // Portal: an open dialog hides the rest of the page from screen readers. At the top, away from the dialog buttons.
  return (
    <Portal key={message.id}>
      <Snackbar
        open={open}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        autoHideDuration={message.severity === 'success' && !message.deshacer ? 4000 : 8000}
        onClose={(_, reason) => reason !== 'clickaway' && setOpen(false)}
        sx={{ displayPrint: 'none' }}
      >
        <Alert
          variant="outlined"
          severity={message.severity}
          onClose={() => setOpen(false)}
          // An action takes the place of the close button
          action={message.deshacer && (
            <>
              <Button size="small" onClick={() => { message.deshacer?.(); setOpen(false) }}>Deshacer</Button>
              <IconButton size="small" color="inherit" aria-label="Cerrar" onClick={() => setOpen(false)}><Close fontSize="small" /></IconButton>
            </>
          )}
          sx={(theme) => ({
            alignItems: 'center',
            '& .MuiAlert-action': { alignItems: 'center', pt: 0 },
            minWidth: { sm: 320 },
            maxWidth: 560,
            fontSize: '1rem',
            color: theme.vars!.palette.text.primary,
            bgcolor: theme.vars!.palette.background.paper,
            borderColor: theme.vars!.palette.divider,
            borderLeft: `4px solid ${theme.vars!.palette[message.severity].main}`,
            boxShadow: theme.vars!.shadows[8],
          })}
        >
          {message.text}
        </Alert>
      </Snackbar>
    </Portal>
  )
}
