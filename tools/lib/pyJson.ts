/**
 * JSON text the way Python's json.dumps(value, indent=n, ensure_ascii=False) writes it, so the art files the item-art
 * tools write stay byte for byte what they were. A Map keeps its insertion order even for keys like "1" (a plain
 * object would move them first): legends whose letters include digits use one.
 */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | ReadonlyMap<string, JsonValue>
  | { readonly [key: string]: JsonValue }

export function pyJson(value: JsonValue, indent: number): string {
  return write(value, indent, 0)
}

function write(value: JsonValue, indent: number, depth: number): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  const pad = ' '.repeat(indent * (depth + 1))
  const end = ' '.repeat(indent * depth)
  if (Array.isArray(value)) {
    const items = value as readonly JsonValue[]
    if (!items.length) return '[]'
    return `[\n${items.map((v) => pad + write(v, indent, depth + 1)).join(',\n')}\n${end}]`
  }
  const entries: [string, JsonValue][] =
    value instanceof Map ? [...value.entries()] : Object.entries(value as { [key: string]: JsonValue })
  if (!entries.length) return '{}'
  const body = entries.map(([k, v]) => `${pad}${JSON.stringify(k)}: ${write(v, indent, depth + 1)}`).join(',\n')
  return `{\n${body}\n${end}}`
}
