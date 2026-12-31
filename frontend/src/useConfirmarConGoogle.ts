import { useCallback, useRef, useState } from 'react'
import { getSession } from './auth'

/** A user without a password confirms with Google, whose button also sends the form. */
export function useConfirmarConGoogle() {
  // Fixed while the dialog closes, when the session already changed
  const [conGoogle] = useState(() => getSession()?.hasPassword === false)
  const formRef = useRef<HTMLFormElement>(null)
  const credential = useRef('')
  const enviar = useCallback((value: string) => {
    credential.current = value
    // Validates like the button of a form
    formRef.current?.requestSubmit()
  }, [])
  return { conGoogle, formRef, credential, enviar }
}
