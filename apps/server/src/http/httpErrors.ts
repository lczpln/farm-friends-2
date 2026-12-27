/** Largest JSON body the game API accepts (a character look or a farm name is far smaller). */
export const MAX_JSON_BODY_BYTES = 16 * 1024

export const HTTP_STATUS = {
  ok: 200,
  created: 201,
  noContent: 204,
  badRequest: 400,
  unauthorized: 401,
  forbidden: 403,
  notFound: 404,
  conflict: 409,
  payloadTooLarge: 413,
  /** The client was built for another protocol version (shared PROTOCOL_VERSION): it reloads. */
  upgradeRequired: 426,
  internalError: 500,
} as const

/** Error codes the client reads from `{ error }` (pt-BR, like the client's AccountErrorCode). */
export const HTTP_ERROR_CODE = {
  unauthenticated: 'nao-autenticado',
  notFound: 'nao-encontrado',
  invalidJson: 'json-invalido',
  bodyTooLarge: 'corpo-grande-demais',
  invalidClock: 'relogio-invalido',
  invalidReport: 'relatorio-invalido',
  invalidDevice: 'aparelho-invalido',
  protocolOutdated: 'versao-antiga',
  internal: 'erro-interno',
} as const

/** Error code for a status Fastify raised itself (bad JSON, body too large); undefined means a server fault. */
export function errorCodeForStatus(status: number | undefined): string | undefined {
  if (status === HTTP_STATUS.payloadTooLarge) return HTTP_ERROR_CODE.bodyTooLarge
  if (status === HTTP_STATUS.badRequest) return HTTP_ERROR_CODE.invalidJson
  return undefined
}
