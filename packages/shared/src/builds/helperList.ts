/** Who helped with a job, in a few words: "Bia", "Bia e Téo", "Bia e mais 2". */
export function helperList(names: readonly string[]): string {
  return names.length > 2 ? `${names[0]} e mais ${names.length - 1}` : names.join(' e ')
}
