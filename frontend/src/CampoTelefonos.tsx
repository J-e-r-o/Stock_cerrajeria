import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import { Autocomplete, Box, Button, IconButton, Link, TextField } from '@mui/material'
import { useState } from 'react'
import { aGuardar, legible, ordenar, PAISES, pegar, type Telefono } from './telefonos'
import CampoTexto from './CampoTexto'

/** Phone numbers, each with its country. A form reads them with getAll('telefonos'): the empty ones come as ''. */
export default function CampoTelefonos({ defaultValue = [] }: { defaultValue?: string[] }) {
  const [filas, setFilas] = useState(() => defaultValue.map((texto, key) => ({ key, ...ordenar({ pais: 'UY', texto }) })))
  const [siguiente, setSiguiente] = useState(defaultValue.length)

  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      {filas.map((fila) => {
        const cambiar = (cambios: Partial<Telefono>) =>
          setFilas((actual) => actual.map((item) => item.key === fila.key ? { ...item, ...cambios } : item))
        const numero = aGuardar(fila)
        return (
          <Box
            key={fila.key}
            sx={{ display: 'grid', gap: 1, alignItems: 'start', gridTemplateColumns: { xs: '1fr 40px', sm: '1fr 1fr 40px' } }}
          >
            <Autocomplete
              sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}
              options={PAISES}
              value={PAISES.find(({ pais }) => pais === fila.pais)}
              onChange={(_, { pais }) => cambiar({ pais })}
              disableClearable
              autoHighlight
              noOptionsText="No se encontró ninguno"
              renderInput={(params) => <TextField {...params} label="País" />}
            />
            <CampoTexto
              label="Número"
              type="tel"
              limite={30}
              autoFocus={fila.key >= defaultValue.length}
              value={fila.texto}
              onChange={(event) => {
                const texto = event.target.value
                // Some phone keyboards paste without a paste event: several characters arrive at once
                const pegado = texto.length > fila.texto.length + 1 ? pegar(texto, fila.pais) : undefined
                cambiar(pegado ?? { texto })
              }}
              onBlur={() => cambiar(ordenar(fila))}
              onPaste={(event) => {
                const pegado = pegar(event.clipboardData.getData('text'), fila.pais)
                if (!pegado) return
                event.preventDefault()
                cambiar(pegado)
              }}
              inputRef={(input: HTMLInputElement | null) =>
                input?.setCustomValidity(fila.texto.trim() && !numero ? 'Este número no es válido para el país elegido.' : '')}
            />
            <IconButton
              aria-label="Quitar contacto"
              onClick={() => setFilas((actual) => actual.filter(({ key }) => key !== fila.key))}
              sx={{ mt: 1 }}
            >
              <DeleteOutlined />
            </IconButton>
            <input type="hidden" name="telefonos" value={numero ?? ''} />
          </Box>
        )
      })}
      <Button
        startIcon={<AddOutlined />}
        onClick={() => {
          setFilas((actual) => [...actual, { key: siguiente, pais: 'UY', texto: '' }])
          setSiguiente((actual) => actual + 1)
        }}
        sx={{ justifySelf: 'start' }}
      >
        Agregar contacto
      </Button>
    </Box>
  )
}

/** The numbers in a table. Touching one calls it. */
export function Telefonos({ numeros }: { numeros: string[] }) {
  if (!numeros.length) return '-'
  return (
    <Box>
      {numeros.map((numero, indice) => (
        <Box key={indice}><Link href={`tel:${numero}`} sx={{ whiteSpace: 'nowrap' }}>{legible(numero)}</Link></Box>
      ))}
    </Box>
  )
}
