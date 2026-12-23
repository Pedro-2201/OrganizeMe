// Cliente HTTP centralizado para chamadas à API do OrganizeMe.
// Usa cookies HttpOnly (credentials: 'include'), renova o Access Token via
// /api/auth/refresh com deduplicação concorrente (single-flight) e trata 401/403 em um único ponto.

const AUTH_ENDPOINTS_WITHOUT_REFRESH = new Set([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
])

let unauthorizedHandler = null
let refreshPromise = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => Boolean(res.ok))
      .catch(() => false)
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

export class ApiError extends Error {
  constructor(message, status, { isAuthError = false, fieldErrors = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.isAuthError = isAuthError
    this.fieldErrors = fieldErrors
  }
}

export async function apiFetch(url, options = {}) {
  const {
    headers = {},
    skipAuthRedirect = false,
    skipRefresh = false,
    _retried = false,
    defaultErrorMessage = 'Erro na comunicação com o servidor.',
    ...fetchOptions
  } = options

  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData
  const requestHeaders = {
    ...(fetchOptions.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  }

  const response = await fetch(url, {
    ...fetchOptions,
    credentials: 'include',
    headers: requestHeaders,
  })

  if (
    response.status === 401 &&
    !skipRefresh &&
    !_retried &&
    !AUTH_ENDPOINTS_WITHOUT_REFRESH.has(url)
  ) {
    const refreshed = await refreshAccessToken()
    if (refreshed) {
      return apiFetch(url, { ...options, _retried: true })
    }
  }

  if ((response.status === 401 || response.status === 403) && !skipAuthRedirect) {
    if (unauthorizedHandler) {
      unauthorizedHandler()
    }
    throw new ApiError('Sessão expirada. Faça login novamente.', response.status, {
      isAuthError: true,
    })
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    const fieldErrors =
      data.fieldErrors &&
      typeof data.fieldErrors === 'object' &&
      !Array.isArray(data.fieldErrors)
        ? data.fieldErrors
        : null
    throw new ApiError(data.message || defaultErrorMessage, response.status, {
      fieldErrors,
    })
  }

  if (response.status === 204) {
    return null
  }

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return response.json()
  }

  return null
}
