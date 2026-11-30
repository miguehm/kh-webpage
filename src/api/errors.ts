import i18n from '../i18n'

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
    return (
      this.status === 401 ||
      this.status === 403 ||
      this.code === 'missing_api_key' ||
      this.code === 'missing_token' ||
      this.code === 'token_expired' ||
      this.code === 'invalid_token' ||
      this.code === 'invalid_credentials'
    )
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
    const key = `errors.${error.code}`
    return i18n.t(key, { defaultValue: i18n.t('errors.unknown') })
  }
  if (error instanceof Error) return error.message
  return i18n.t('errors.unknown')
}
