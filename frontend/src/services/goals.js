import { apiFetch } from './api'

/**
 * Lista todos os objetivos (Goals) do usuário autenticado.
 */
export function listGoals() {
  return apiFetch('/api/goals', {
    defaultErrorMessage: 'Não foi possível carregar os objetivos.',
  })
}

/**
 * Cria um novo objetivo.
 */
export function createGoal(goalData) {
  return apiFetch('/api/goals', {
    method: 'POST',
    body: JSON.stringify(goalData),
    defaultErrorMessage: 'Não foi possível salvar o objetivo.',
  })
}

/**
 * Atualiza um objetivo existente pelo ID.
 */
export function updateGoal(goalId, goalData) {
  return apiFetch(`/api/goals/${goalId}`, {
    method: 'PUT',
    body: JSON.stringify(goalData),
    defaultErrorMessage: 'Não foi possível salvar o objetivo.',
  })
}

/**
 * Alterna o status de conclusão (completed) de um objetivo.
 */
export function toggleGoal(goalId) {
  return apiFetch(`/api/goals/${goalId}/toggle`, {
    method: 'PATCH',
    defaultErrorMessage: 'Não foi possível atualizar o objetivo.',
  })
}

/**
 * Remove um objetivo pelo ID.
 */
export function deleteGoal(goalId) {
  return apiFetch(`/api/goals/${goalId}`, {
    method: 'DELETE',
    defaultErrorMessage: 'Não foi possível excluir o objetivo.',
  })
}
