import { apiFetch } from './api'

/**
 * Obtém os dados do usuário autenticado validando a sessão atual.
 */
export function getCurrentUser() {
  return apiFetch('/api/auth/me', { skipAuthRedirect: true })
}

/**
 * Autentica o usuário pelas credenciais informadas.
 */
export function loginUser({ email, password }) {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    skipAuthRedirect: true,
    defaultErrorMessage: 'Email ou senha incorretos.',
    body: JSON.stringify({ email, password }),
  })
}

/**
 * Cadastra uma nova conta de usuário.
 */
export function registerUser({ name, email, password }) {
  return apiFetch('/api/auth/register', {
    method: 'POST',
    skipAuthRedirect: true,
    defaultErrorMessage: 'Não foi possível criar a conta. Tente novamente.',
    body: JSON.stringify({ name, email, password }),
  })
}

/**
 * Encerra a sessão revogando o Refresh Token e limpando os cookies no servidor.
 * Erros de rede são ignorados para garantir limpeza local da sessão.
 */
export function logoutUser() {
  return apiFetch('/api/auth/logout', {
    method: 'POST',
    skipAuthRedirect: true,
    skipRefresh: true,
  }).catch(() => {})
}
