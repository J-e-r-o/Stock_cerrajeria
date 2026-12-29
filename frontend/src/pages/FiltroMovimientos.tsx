import { Box, Button, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from '@mui/material'
import { useState, type FormEvent } from 'react'
import Buscador from '../Buscador'
import CampoHora from '../CampoHora'
import type { Filtro } from '../filtroMovimientos'
import FormDialog from '../FormDialog'
import { CANALES, PAGOS, TIPOS } from '../format'

type Opcion = { id: number; nombre: string; sku?: string }
type Props = {
  inicial: Filtro; onClose: () => void; onAplicar: (filtro: Filtro) => void
  usuarios: Map<string, string>
  articulos?: Opcion[]; almacenes?: Opcion[]; clientes?: Opcion[]; proveedores?: Opcion[]
}

export default function FiltroMovimientos({ open, ...props }: Props & { open: boolean }) {
  return <FormDialog open={open} onClose={props.onClose} fullWidth maxWidth="sm"><Campos {...props} /></FormDialog>
}

/** Mounted each time it opens, so it starts from the filter in use */
function Campos({ inicial, onClose, onAplicar, usuarios, articulos, almacenes, clientes, proveedores }: Props) {
  const [filtro, setFiltro] = useState(inicial)
  const cambiar = (cambio: Partial<Filtro>) => setFiltro((actual) => ({ ...actual, ...cambio }))
  const lista = (campo: 'tipo' | 'formaPago' | 'canal' | 'usuario', label: string, opciones: Iterable<[string, string]>) => (
    <TextField select label={label} value={filtro[campo]} onChange={(event) => cambiar({ [campo]: event.target.value })}
      slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
      <MenuItem value="">Todos</MenuItem>
      {[...opciones].map(([valor, nombre]) => <MenuItem key={valor} value={valor}>{nombre}</MenuItem>)}
    </TextField>
  )

  return (
    <Box component="form" onSubmit={(event: FormEvent) => { event.preventDefault(); onAplicar(filtro) }}>
      <DialogTitle>Filtrar movimientos</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: '3fr 2fr', mt: 1 }}>
          <TextField label="Desde" type="date" value={filtro.desde} onChange={(event) => cambiar({ desde: event.target.value })}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: filtro.hasta || undefined } }} />
          <CampoHora label="Hora desde" placeholder="00:00" disabled={!filtro.desde} value={filtro.horaDesde} onChange={(horaDesde) => cambiar({ horaDesde })} />
          <TextField label="Hasta" type="date" value={filtro.hasta} onChange={(event) => cambiar({ hasta: event.target.value })}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: filtro.desde || undefined } }} />
          <CampoHora label="Hora hasta" placeholder="23:59" disabled={!filtro.hasta} value={filtro.horaHasta} onChange={(horaHasta) => cambiar({ horaHasta })} />
        </Box>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, mt: 2 }}>
          <Buscador label="Productos" multiple options={articulos} value={filtro.articulos} onChange={(ids) => cambiar({ articulos: ids })} sx={{ gridColumn: '1 / -1' }} />
          {lista('tipo', 'Tipo', Object.entries(TIPOS))}
          <Buscador label="Almacén" options={almacenes} value={filtro.almacen} onChange={(almacen) => cambiar({ almacen })} />
          <Buscador label="Cliente" options={clientes} value={filtro.cliente} onChange={(cliente) => cambiar({ cliente })} />
          <Buscador label="Proveedor" options={proveedores} value={filtro.proveedor} onChange={(proveedor) => cambiar({ proveedor })} />
          {lista('formaPago', 'Forma de pago', Object.entries(PAGOS))}
          {lista('canal', 'Canal de venta', Object.entries(CANALES))}
          {lista('usuario', 'Usuario', usuarios)}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button type="submit" variant="contained">Aplicar</Button>
      </DialogActions>
    </Box>
  )
}
