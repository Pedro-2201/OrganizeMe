import { apiFetch } from './api'

/**
 * Lista todas as tarefas (Tasks) do usuário autenticado.
 */
export function listTasks() {
  return apiFetch('/api/tasks', {
    defaultErrorMessage: 'Não foi possível carregar as tasks.',
  })
}

/**
 * Cria uma nova tarefa.
 */
export function createTask(taskData) {
  return apiFetch('/api/tasks', {
    method: 'POST',
    body: JSON.stringify(taskData),
    defaultErrorMessage: 'Não foi possível salvar a task.',
  })
}

/**
 * Atualiza uma tarefa existente pelo ID.
 */
export function updateTask(taskId, taskData) {
  return apiFetch(`/api/tasks/${taskId}`, {
    method: 'PUT',
    body: JSON.stringify(taskData),
    defaultErrorMessage: 'Não foi possível salvar a task.',
  })
}

/**
 * Alterna o status de conclusão (completed) de uma tarefa.
 */
export function toggleTask(taskId) {
  return apiFetch(`/api/tasks/${taskId}/toggle`, {
    method: 'PATCH',
    defaultErrorMessage: 'Não foi possível atualizar a task.',
  })
}

/**
 * Remove uma tarefa pelo ID.
 */
export function deleteTask(taskId) {
  return apiFetch(`/api/tasks/${taskId}`, {
    method: 'DELETE',
    defaultErrorMessage: 'Não foi possível excluir a task.',
  })
}
