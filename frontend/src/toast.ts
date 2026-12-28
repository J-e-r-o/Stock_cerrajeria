export type ToastMessage = { text: string; severity: 'success' | 'warning' | 'error'; deshacer?: () => void }

let listener: ((message: ToastMessage) => void) | undefined

/** Shows a notice over the page. Outside the Layout (login) nobody listens: those screens show their own errors. */
export function toast(text: string, severity: ToastMessage['severity'] = 'success', deshacer?: () => void) {
  listener?.({ text, severity, deshacer })
}

export function onToast(show: (message: ToastMessage) => void) {
  listener = show
  return () => { listener = undefined }
}
