import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { toast } from '../toast'

export type Programacion = { dia: number | null }

// The API takes it as the last day of a shorter month
const ULTIMO = 31

/** Chooses the day of the month for the automatic closing. Touching one saves it. */
export default function ProgramarCierre({ open, programado, onClose }: { open: boolean; programado: number | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const guardar = useMutation({
    mutationFn: (nuevo: number | null) => api<Programacion>('/api/v1/stock-mensual/programacion', {
      method: 'PUT', body: JSON.stringify({ dia: nuevo }),
    }),
    onSuccess: (guardada) => {
      queryClient.setQueryData(['cierre-programado'], guardada)
      toast(guardada.dia ? 'Cierre programado' : 'Cierre automático desactivado')
      onClose()
    },
  })

  const opcion = (dia: number) => ({
    variant: dia === programado ? 'contained' as const : 'outlined' as const,
    'aria-pressed': dia === programado,
    disabled: guardar.isPending,
    onClick: () => guardar.mutate(dia),
  })

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>¿Qué día se cierra el mes?</DialogTitle>
      <DialogContent>
        <Button fullWidth {...opcion(ULTIMO)}>El último día del mes</Button>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, mt: 2 }}>
          {Array.from({ length: 28 }, (_, i) => (
            <Button key={i} {...opcion(i + 1)} aria-label={`El día ${i + 1}`} sx={{ minWidth: 0, p: 0 }}>{i + 1}</Button>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        {programado && (
          <Button color="error" disabled={guardar.isPending} onClick={() => guardar.mutate(null)} sx={{ mr: 'auto' }}>Dejar de programar</Button>
        )}
        <Button onClick={onClose}>Cancelar</Button>
      </DialogActions>
    </Dialog>
  )
}
