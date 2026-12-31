import AddPhotoAlternateOutlined from '@mui/icons-material/AddPhotoAlternateOutlined'
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined'
import { Alert, Box, Button, DialogActions, DialogContent, DialogTitle, Divider, Stack } from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { API, api } from './api'
import CampoTexto from './CampoTexto'
import FormDialog from './FormDialog'

const MAX_LADO = 1000

// The uploaded ones are saved without the server, which can change
const direccion = (url: string) => url.startsWith('/') ? API + url : url

const esWeb = (url: string) => /^https?:\/\/\S+$/i.test(url) && URL.canParse(url)

/** Smaller JPEG of the photo: one from a phone weighs several MB */
async function achicar(archivo: File) {
  const foto = await createImageBitmap(archivo)
  const escala = Math.min(1, MAX_LADO / Math.max(foto.width, foto.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(foto.width * escala))
  canvas.height = Math.max(1, Math.round(foto.height * escala))
  const dibujo = canvas.getContext('2d')!
  // JPEG has no transparency: without this it would turn black
  dibujo.fillStyle = '#fff'
  dibujo.fillRect(0, 0, canvas.width, canvas.height)
  dibujo.drawImage(foto, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((listo, error) =>
    canvas.toBlob((blob) => blob ? listo(blob) : error(new Error('toBlob')), 'image/jpeg', 0.85))
}

/** Image of an article, from a file or from the web. A form reads its address by name. */
export default function CampoImagen({ name, defaultValue }: { name: string; defaultValue: string }) {
  const [url, setUrl] = useState(defaultValue)
  const [open, setOpen] = useState(false)

  return (
    // start: level with the field next to it, whatever help text that one has below
    <Stack direction="row" sx={{ gap: 2, alignItems: 'center', alignSelf: 'start' }}>
      <input type="hidden" name={name} value={url} />
      {url && <Miniatura src={url} alt="Imagen del artículo" lado={96} />}
      <Stack sx={{ flex: 1, alignItems: url ? 'flex-start' : 'stretch' }}>
        {/* 56 is the height of a field */}
        <Button variant="outlined" startIcon={<AddPhotoAlternateOutlined />} onClick={() => setOpen(true)} sx={{ minHeight: url ? 44 : 56 }}>
          {url ? 'Cambiar imagen' : 'Agregar imagen'}
        </Button>
        {url && <Button color="error" onClick={() => setUrl('')}>Quitar imagen</Button>}
      </Stack>
      <FormDialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <Elegir onCancel={() => setOpen(false)} onElegida={(elegida) => { setUrl(elegida); setOpen(false) }} />
      </FormDialog>
    </Stack>
  )
}

function Elegir({ onCancel, onElegida }: { onCancel: () => void; onElegida: (url: string) => void }) {
  const [web, setWeb] = useState('')
  const [foto, setFoto] = useState<{ blob: Blob; src: string }>()
  const [error, setError] = useState('')
  // Address of the preview that did load, to never save one that does not show
  const [cargada, setCargada] = useState('')
  const src = foto?.src ?? (esWeb(web.trim()) ? web.trim() : '')

  const subir = useMutation({
    mutationFn: (blob: Blob) => api<{ url: string }>('/api/v1/imagenes', {
      method: 'POST', headers: { 'Content-Type': blob.type }, body: blob,
    }),
    onSuccess: ({ url }) => onElegida(url),
  })

  async function elegirArchivo(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const archivo = input.files?.[0]
    if (!archivo) return
    setError('')
    try {
      const blob = await achicar(archivo)
      setFoto({ blob, src: URL.createObjectURL(blob) })
      setWeb('')
    } catch {
      setError('No se pudo abrir ese archivo. Pruebe con una imagen JPG o PNG.')
    }
    // To be able to choose the same file again
    input.value = ''
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    // React sends it on to the form of the article, which is around this dialog
    event.stopPropagation()
    if (foto) subir.mutate(foto.blob)
    else onElegida(src)
  }

  return (
    <Box component="form" onSubmit={submit}>
      <DialogTitle>Agregar imagen</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Button component="label" variant="outlined" startIcon={<UploadFileOutlined />}>
            Seleccionar archivo
            <Box component="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirArchivo}
              sx={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
          </Button>
          <Divider>o</Divider>
          <CampoTexto
            label="Dirección web de la imagen"
            placeholder="https://"
            value={web}
            onChange={(event) => { setWeb(event.target.value); setFoto(undefined); setError('') }}
            error={!!web && !src}
            helperText={web && !src ? 'Debe empezar con http:// o https://' : undefined}
            limite={2048}
            slotProps={{ htmlInput: { inputMode: 'url' } }}
          />
          {error && <Alert severity="error">{error}</Alert>}
          {src && !error && (
            <Box sx={{ textAlign: 'center' }}>
              <Miniatura key={src} src={src} alt="Vista previa" lado={200}
                onLoad={() => setCargada(src)}
                onError={() => setError('No se encontró una imagen en esa dirección. Debe ser la dirección de la imagen, no la de la página.')} />
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancelar</Button>
        <Button type="submit" variant="contained" loading={subir.isPending} disabled={!src || cargada !== src}>Usar imagen</Button>
      </DialogActions>
    </Box>
  )
}

export function Miniatura({ lado, src, ...img }: { src: string; alt: string; lado: number; onLoad?: () => void; onError?: () => void }) {
  return (
    <Box component="img" referrerPolicy="no-referrer" src={direccion(src)} {...img}
      sx={{ width: lado, height: lado, objectFit: 'contain', border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: '#fff' }} />
  )
}
