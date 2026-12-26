/** Values of every field inside, to know if something changed. From the DOM because MUI selects do not send input events. */
export const formValues = (node: HTMLElement) =>
  JSON.stringify([...node.querySelectorAll<HTMLInputElement>('input, textarea')].map((field) => field.value))
