export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly field?: string | null
  readonly itemId?: string | null
  readonly taskId?: string | null
  readonly shoppingItemId?: string | null
  readonly currentRevision?: number | null
  readonly retryAfterSeconds?: number | null

  constructor(
    message: string,
    options: {
      status?: number
      code?: string
      field?: string | null
      itemId?: string | null
      taskId?: string | null
      shoppingItemId?: string | null
      currentRevision?: number | null
      retryAfterSeconds?: number | null
    } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = options.status ?? 0
    this.code = options.code ?? 'network_error'
    this.field = options.field
    this.itemId = options.itemId
    this.taskId = options.taskId
    this.shoppingItemId = options.shoppingItemId
    this.currentRevision = options.currentRevision
    this.retryAfterSeconds = options.retryAfterSeconds
  }

  get isOffline(): boolean {
    return this.code === 'network_error' || this.code === 'timeout'
  }

  get isAuth(): boolean {
    return this.status === 401 || this.status === 403 || this.code === 'missing_api_key'
  }

  get isConflict(): boolean {
    return this.status === 412 || this.code === 'revision_conflict'
  }

  get isRetryable(): boolean {
    return (
      this.isOffline ||
      this.status === 408 ||
      this.status === 425 ||
      this.status === 429 ||
      this.status >= 500
    )
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'missing_api_key':
        return 'Falta la API key'
      case 'network_error':
        return 'Sin conexión con el servidor'
      case 'timeout':
        return 'El servidor tardó demasiado'
      case 'unauthorized':
        return 'API key inválida'
      case 'forbidden':
        return 'Las escrituras están deshabilitadas'
      case 'revision_conflict':
        return 'El elemento cambió en otro dispositivo'
      case 'precondition_required':
        return 'Falta la revisión del elemento'
      case 'payload_too_large':
        return 'El texto es demasiado grande'
      case 'invalid_request':
        return error.message
      default:
        return error.message || 'Error del servidor'
    }
  }
  if (error instanceof Error) return error.message
  return 'Error inesperado'
}
