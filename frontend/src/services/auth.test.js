import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from './api'
import { getCurrentUser, loginUser, logoutUser, registerUser } from './auth'

vi.mock('./api', () => ({
  apiFetch: vi.fn(),
}))

describe('services/auth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('getCurrentUser consulta GET /api/auth/me com skipAuthRedirect', async () => {
    apiFetch.mockResolvedValue({ name: 'Maria Silva', email: 'maria@email.com' })

    const result = await getCurrentUser()

    expect(apiFetch).toHaveBeenCalledWith('/api/auth/me', { skipAuthRedirect: true })
    expect(result).toEqual({ name: 'Maria Silva', email: 'maria@email.com' })
  })

  it('loginUser envia POST /api/auth/login com credenciais em JSON', async () => {
    apiFetch.mockResolvedValue({ token: 'jwt', name: 'Maria Silva', email: 'maria@email.com' })

    await loginUser({ email: 'maria@email.com', password: 'Senha@123' })

    expect(apiFetch).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      skipAuthRedirect: true,
      defaultErrorMessage: 'Email ou senha incorretos.',
      body: JSON.stringify({ email: 'maria@email.com', password: 'Senha@123' }),
    })
  })

  it('registerUser envia POST /api/auth/register com dados do usuário', async () => {
    apiFetch.mockResolvedValue({ token: 'jwt', name: 'Maria Silva', email: 'maria@email.com' })

    await registerUser({ name: 'Maria Silva', email: 'maria@email.com', password: 'Senha@123' })

    expect(apiFetch).toHaveBeenCalledWith('/api/auth/register', {
      method: 'POST',
      skipAuthRedirect: true,
      defaultErrorMessage: 'Não foi possível criar a conta. Tente novamente.',
      body: JSON.stringify({
        name: 'Maria Silva',
        email: 'maria@email.com',
        password: 'Senha@123',
      }),
    })
  })

  it('logoutUser envia POST /api/auth/logout sem redirect/refresh e ignora falha de rede', async () => {
    apiFetch.mockRejectedValue(new Error('Offline'))

    await expect(logoutUser()).resolves.toBeUndefined()
    expect(apiFetch).toHaveBeenCalledWith('/api/auth/logout', {
      method: 'POST',
      skipAuthRedirect: true,
      skipRefresh: true,
    })
  })
})
