import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from './api'
import { createGoal, deleteGoal, listGoals, toggleGoal, updateGoal } from './goals'

vi.mock('./api', () => ({
  apiFetch: vi.fn(),
}))

describe('services/goals', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('listGoals consulta GET /api/goals', async () => {
    apiFetch.mockResolvedValue([])

    await listGoals()

    expect(apiFetch).toHaveBeenCalledWith('/api/goals', {
      defaultErrorMessage: 'Não foi possível carregar os objetivos.',
    })
  })

  it('createGoal envia POST /api/goals com body JSON', async () => {
    const payload = { title: 'Novo objetivo', targetDate: '2026-12-31' }
    apiFetch.mockResolvedValue({ id: 1, ...payload })

    await createGoal(payload)

    expect(apiFetch).toHaveBeenCalledWith('/api/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
      defaultErrorMessage: 'Não foi possível salvar o objetivo.',
    })
  })

  it('updateGoal envia PUT /api/goals/:id com body JSON', async () => {
    const payload = { id: 20, title: 'Objetivo atualizado' }
    apiFetch.mockResolvedValue(payload)

    await updateGoal(20, payload)

    expect(apiFetch).toHaveBeenCalledWith('/api/goals/20', {
      method: 'PUT',
      body: JSON.stringify(payload),
      defaultErrorMessage: 'Não foi possível salvar o objetivo.',
    })
  })

  it('toggleGoal envia PATCH /api/goals/:id/toggle', async () => {
    apiFetch.mockResolvedValue({ id: 20, completed: true })

    await toggleGoal(20)

    expect(apiFetch).toHaveBeenCalledWith('/api/goals/20/toggle', {
      method: 'PATCH',
      defaultErrorMessage: 'Não foi possível atualizar o objetivo.',
    })
  })

  it('deleteGoal envia DELETE /api/goals/:id', async () => {
    apiFetch.mockResolvedValue(null)

    await deleteGoal(20)

    expect(apiFetch).toHaveBeenCalledWith('/api/goals/20', {
      method: 'DELETE',
      defaultErrorMessage: 'Não foi possível excluir o objetivo.',
    })
  })
})
