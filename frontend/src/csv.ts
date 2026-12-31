/**
 * One cell. A text that a spreadsheet would take as a formula gets an apostrophe in front, so it stays a text.
 * Also after a ; inside the text: Excel in Spanish separates the columns with it.
 */
export const celda = (valor: string | number) => {
  const texto = typeof valor === 'string' ? valor.replace(/(^|[;\t\r\n])(?=["\s]*[=+\-@])/g, "$1'") : String(valor)
  return `"${texto.replaceAll('"', '""')}"`
}

export function descargarCsv(nombre: string, filas: Array<Array<string | number>>) {
  const csv = filas.map((fila) => fila.map(celda).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = nombre
  link.click()
  URL.revokeObjectURL(url)
}
