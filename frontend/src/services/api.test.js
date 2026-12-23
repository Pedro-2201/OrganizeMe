import { describe, expect, it, vi } from 'vitest'
import { apiFetch, setUnauthorizedHandler } from './api'

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({
      'content-type': body === null ? '' : 'application/json',
    }),
    json: async () => body,
  }
}

describe('apiFetch — renovação automática com Refresh Token (single-flight)', () => {
  it('renova o access token via /api/auth/refresh ao receber 401 e repete a requisição original', async () => {
    let tasksCalls = 0
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      if (url === '/api/tasks') {
        tasksCalls += 1
        return tasksCalls === 1
          ? jsonResponse({ message: 'Expirado' }, 401)
          : jsonResponse([{ id: 1, title: 'Task restaurada' }], 200)
      }
      if (url === '/api/auth/refresh' && init.method === 'POST') {
        return jsonResponse({ token: 'new-access', name: 'Maria', email: 'maria@email.com' }, 200)
      }
      throw new Error(`Chamada inesperada: ${url}`)
    })

    const data = await apiFetch('/api/tasks')

    expect(data).toEqual([{ id: 1, title: 'Task restaurada' }])
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/refresh',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    )
    expect(tasksCalls).toBe(2)
  })

  it('deduplica chamadas simultâneas disparando apenas um /api/auth/refresh', async () => {
    let refreshCalls = 0
    let tasksCalls = 0
    let goalsCalls = 0
    let resolveRefresh

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url === '/api/tasks') {
        tasksCalls += 1
        return tasksCalls === 1
          ? jsonResponse({ message: 'Expirado' }, 401)
          : jsonResponse([{ id: 1, title: 'Task' }], 200)
      }
      if (url === '/api/goals') {
        goalsCalls += 1
        return goalsCalls === 1
          ? jsonResponse({ message: 'Expirado' }, 401)
          : jsonResponse([{ id: 10, title: 'Goal' }], 200)
      }
      if (url === '/api/auth/refresh') {
        refreshCalls += 1
        return new Promise((resolve) => {
          resolveRefresh = () => resolve(jsonResponse({ token: 'new-access' }, 200))
        })
      }
      throw new Error(`Chamada inesperada: ${url}`)
    })

    const pendingRequests = Promise.all([apiFetch('/api/tasks'), apiFetch('/api/goals')])
    await vi.waitFor(() => expect(refreshCalls).toBe(1))
    resolveRefresh()

    const [tasks, goals] = await pendingRequests
    expect(tasks).toEqual([{ id: 1, title: 'Task' }])
    expect(goals).toEqual([{ id: 10, title: 'Goal' }])
    expect(refreshCalls).toBe(1)
  })

  it('aciona unauthorizedHandler e lança ApiError com isAuthError quando o refresh falha', async () => {
    const unauthorizedHandler = vi.fn()
    setUnauthorizedHandler(unauthorizedHandler)

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url === '/api/tasks') return jsonResponse({ message: 'Não autenticado' }, 401)
      if (url === '/api/auth/refresh') return jsonResponse({ message: 'Refresh expirado' }, 401)
      throw new Error(`Chamada inesperada: ${url}`)
    })

    await expect(apiFetch('/api/tasks')).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      isAuthError: true,
    })
    expect(unauthorizedHandler).toHaveBeenCalledTimes(1)
    setUnauthorizedHandler(null)
  })

  it('não tenta chamar /api/auth/refresh em endpoints de autenticação como /api/auth/login', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(jsonResponse({ message: 'Email ou senha incorretos.' }, 401))

    await expect(
      apiFetch('/api/auth/login', { method: 'POST', skipAuthRedirect: true })
    ).rejects.toMatchObject({
      status: 401,
      message: 'Email ou senha incorretos.',
    })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })
})
