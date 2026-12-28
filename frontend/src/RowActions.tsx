import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { Button, Stack } from '@mui/material'
import type { ReactNode } from 'react'

/** Buttons of a table row, with text: an icon alone is not clear for everybody */
export default function RowActions({ item, name, onEdit, onDelete, children }: {
  item: string; name: string; onEdit: () => void; onDelete: () => void; children?: ReactNode
}) {
  return (
    <Stack direction="row" sx={{ flex: 1, gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {children}
      <Button startIcon={<EditOutlined />} aria-label={`Editar ${name}`} onClick={onEdit}>Editar</Button>
      <Button color="error" startIcon={<DeleteOutlined />} aria-label={`Eliminar ${item} ${name}`} onClick={onDelete}>Eliminar {item}</Button>
    </Stack>
  )
}
