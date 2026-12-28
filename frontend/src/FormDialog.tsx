import { Dialog, type DialogProps } from '@mui/material'
import { useRef } from 'react'
import { formValues } from './formValues'

/** Dialog with fields: once something was filled in, clicking outside or Escape no longer closes it */
export default function FormDialog({ onClose, filled = false, ...props }: Omit<DialogProps, 'onClose'> & {
  onClose: () => void
  /** It opens with a draft inside */
  filled?: boolean
}) {
  const opened = useRef<{ node: HTMLElement; values: string }>(null)
  // An autocomplete drops unfinished text on the click outside, before the values are compared
  const typed = useRef(false)

  return (
    <Dialog
      {...props}
      onInput={() => { typed.current = true }}
      onClose={() => {
        if (typed.current) return
        if (!opened.current || formValues(opened.current.node) === opened.current.values) onClose()
      }}
      slotProps={{
        transition: {
          onEnter: (node: HTMLElement) => {
            opened.current = { node, values: formValues(node) }
            typed.current = filled
          },
        },
      }}
    />
  )
}
