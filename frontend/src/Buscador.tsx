import AddOutlined from '@mui/icons-material/AddOutlined'
import { Autocomplete, Link, TextField, type SxProps, type Theme } from '@mui/material'
import { useState, type ReactNode } from 'react'
import { LIMITE } from './CampoTexto'
import { POR_PAGINA } from './usePorPartes'

type Opcion = { id: number; nombre: string; sku?: string }

// The option that adds a new one. The ids of the API start at 1
const AGREGAR = 0

// Text without accents, to search "deposito" and find "depósito"
const simple = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const etiqueta = ({ sku, nombre }: Opcion) => sku ? `${sku} - ${nombre}` : nombre

/**
 * List to choose from by typing part of the name. If nothing matches, it offers to add it (see useAgregar).
 * With a name, a form reads the chosen ids from it, separated by commas. Without value, it keeps its own.
 */
export default function Buscador({
  label, options, value, defaultValue = [], onChange, name, multiple = false, required = false, agregar,
  deshabilitadas = [], ocultas, error, helperText, autoFocus, size, sx,
}: {
  label: string
  /** undefined while they load */
  options?: Opcion[]
  value?: number[]
  defaultValue?: number[]
  onChange?: (ids: number[]) => void
  name?: string
  multiple?: boolean
  required?: boolean
  agregar?: { texto: string; ir: (nombre: string) => void }
  deshabilitadas?: number[]
  /** They exist but cannot be chosen now, and the text says why */
  ocultas?: { ids: number[]; texto: string }
  error?: boolean
  helperText?: ReactNode
  autoFocus?: boolean
  size?: 'small'
  sx?: SxProps<Theme>
}) {
  const [propias, setPropias] = useState(defaultValue)
  // Of a long list only draws the first ones, and more when scrolling down
  const [cuantas, setCuantas] = useState(POR_PAGINA)
  const ids = value ?? propias
  const elegidas = ids.flatMap((id) => options?.find((opcion) => opcion.id === id) ?? [])

  return (
    <>
      <Autocomplete<Opcion, boolean>
        sx={sx}
        size={size}
        multiple={multiple}
        options={options ?? []}
        loading={!options}
        value={multiple ? elegidas : elegidas[0] ?? null}
        getOptionLabel={etiqueta}
        getOptionKey={({ id }) => id}
        getOptionDisabled={({ id }) => deshabilitadas.includes(id)}
        isOptionEqualToValue={(opcion, elegida) => opcion.id === elegida.id}
        noOptionsText={ocultas?.ids.length ? ocultas.texto : 'No se encontró ninguno'}
        autoHighlight
        // Every word has to be there, in any order, same rule as the search of Inventario
        filterOptions={(todas, { inputValue }) => {
          const palabras = simple(inputValue).trim().split(/\s+/)
          const parecidas = todas.filter((opcion) => palabras.every((palabra) => simple(etiqueta(opcion)).includes(palabra)))
          // The disabled ones only when nothing else matches: they exist, so it must not offer to add them again
          const visibles = parecidas.filter(({ id }) => !ocultas?.ids.includes(id))
          const elegibles = visibles.filter(({ id }) => !deshabilitadas.includes(id))
          if (elegibles.length) return elegibles.slice(0, cuantas)
          return parecidas.length || !agregar || !options ? visibles.slice(0, cuantas) : [{ id: AGREGAR, nombre: inputValue.trim() }]
        }}
        onInputChange={() => setCuantas(POR_PAGINA)}
        onClose={() => setCuantas(POR_PAGINA)}
        slotProps={{ listbox: { onScroll: ({ currentTarget: { scrollTop, clientHeight, scrollHeight } }) => {
          if (scrollTop + clientHeight > scrollHeight - 200) setCuantas(cuantas + POR_PAGINA)
        } } }}
        renderOption={({ key, ...props }, opcion) => (
          <li key={key} {...props}>
            {opcion.id === AGREGAR
              ? <><AddOutlined fontSize="small" sx={{ mr: 1 }} />Agregar {agregar?.texto}{opcion.nombre && `: ${opcion.nombre}`}</>
              : etiqueta(opcion)}
          </li>
        )}
        onChange={(_, nuevo) => {
          const nuevas = [nuevo].flat().filter((opcion) => opcion !== null)
          const nueva = nuevas.find(({ id }) => id === AGREGAR)
          if (nueva) return agregar?.ir(nueva.nombre)
          setPropias(nuevas.map(({ id }) => id))
          onChange?.(nuevas.map(({ id }) => id))
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            autoFocus={autoFocus}
            error={error}
            // With several, the text is empty again after choosing one
            required={required && !(multiple && ids.length)}
            slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, maxLength: LIMITE }, inputLabel: { ...params.slotProps.inputLabel, required } }}
            helperText={agregar && options?.length === 0
              ? <>Todavía no hay. <Link component="button" type="button" onClick={() => agregar.ir('')}>Agregar {agregar.texto}</Link></>
              : helperText}
          />
        )}
      />
      {name && <input type="hidden" name={name} value={ids.join(',')} />}
    </>
  )
}
