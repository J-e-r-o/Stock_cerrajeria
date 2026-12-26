export type ToastMessage = { text: string; severity: 'success' | 'warning' | 'error' }

let listener: ((message: ToastMessage) => void) | undefined

/** Shows a notice over the page. Outside the Layout (login) nobody listens: those screens show their own errors. */
export function toast(text: string, severity: ToastMessage['severity'] = 'success') {
  listener?.({ text, severity })
}

export function onToast(show: (message: ToastMessage) => void) {
  listener = show
  return () => { listener = undefined }
}
