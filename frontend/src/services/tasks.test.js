import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from './api'
import { createTask, deleteTask, listTasks, toggleTask, updateTask } from './tasks'

vi.mock('./api', () => ({
  apiFetch: vi.fn(),
}))

describe('services/tasks', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('listTasks consulta GET /api/tasks', async () => {
    apiFetch.mockResolvedValue([])

    await listTasks()

    expect(apiFetch).toHaveBeenCalledWith('/api/tasks', {
      defaultErrorMessage: 'Não foi possível carregar as tasks.',
    })
  })

  it('createTask envia POST /api/tasks com body JSON', async () => {
    const payload = { title: 'Nova task', priority: 'HIGH' }
    apiFetch.mockResolvedValue({ id: 1, ...payload })

    await createTask(payload)

    expect(apiFetch).toHaveBeenCalledWith('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
      defaultErrorMessage: 'Não foi possível salvar a task.',
    })
  })

  it('updateTask envia PUT /api/tasks/:id com body JSON', async () => {
    const payload = { id: 10, title: 'Task atualizada' }
    apiFetch.mockResolvedValue(payload)

    await updateTask(10, payload)

    expect(apiFetch).toHaveBeenCalledWith('/api/tasks/10', {
      method: 'PUT',
      body: JSON.stringify(payload),
      defaultErrorMessage: 'Não foi possível salvar a task.',
    })
  })

  it('toggleTask envia PATCH /api/tasks/:id/toggle', async () => {
    apiFetch.mockResolvedValue({ id: 10, completed: true })

    await toggleTask(10)

    expect(apiFetch).toHaveBeenCalledWith('/api/tasks/10/toggle', {
      method: 'PATCH',
      defaultErrorMessage: 'Não foi possível atualizar a task.',
    })
  })

  it('deleteTask envia DELETE /api/tasks/:id', async () => {
    apiFetch.mockResolvedValue(null)

    await deleteTask(10)

    expect(apiFetch).toHaveBeenCalledWith('/api/tasks/10', {
      method: 'DELETE',
      defaultErrorMessage: 'Não foi possível excluir a task.',
    })
  })
})
