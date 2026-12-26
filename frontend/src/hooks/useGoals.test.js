import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useGoals } from './useGoals'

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

describe('useGoals', () => {
  it('carrega metas quando autenticado, calcula activeGoalsCount e recarrega via retryLoadGoals', async () => {
    const notify = vi.fn()
    let getCalls = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url === '/api/goals') {
        getCalls += 1
        if (getCalls === 1) {
          return jsonResponse({ message: 'Erro ao carregar.' }, 500)
        }
        return jsonResponse([
          { id: 10, title: 'Meta ativa', completed: false },
          { id: 11, title: 'Meta concluída', completed: true },
        ])
      }
      throw new Error(`Chamada inesperada: ${url}`)
    })

    const { result } = renderHook(() =>
      useGoals({ isAuthenticated: true, userEmail: 'maria@email.com', notify })
    )

    await waitFor(() => expect(result.current.error).toBe('Erro ao carregar.'))
    expect(result.current.goals).toEqual([])

    act(() => {
      result.current.retryLoadGoals()
    })

    await waitFor(() => expect(result.current.goals).toHaveLength(2))
    expect(result.current.error).toBe('')
    expect(result.current.activeGoalsCount).toBe(1)
  })

  it('cria (POST) e atualiza (PUT) metas notificando sucesso', async () => {
    const notify = vi.fn()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const method = init.method || 'GET'
      if (url === '/api/goals' && method === 'GET') return jsonResponse([])
      if (url === '/api/goals' && method === 'POST') {
        return jsonResponse({ id: 20, title: 'Nova meta', completed: false }, 201)
      }
      if (url === '/api/goals/20' && method === 'PUT') {
        return jsonResponse({ id: 20, title: 'Meta editada', completed: false }, 200)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    const { result } = renderHook(() =>
      useGoals({ isAuthenticated: true, userEmail: 'maria@email.com', notify })
    )
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await act(async () => {
      await result.current.saveGoal({ title: 'Nova meta' })
    })
    expect(result.current.goals).toHaveLength(1)
    expect(notify).toHaveBeenCalledWith('Objetivo "Nova meta" criado com sucesso!', 'success')

    await act(async () => {
      await result.current.saveGoal({ id: 20, title: 'Meta editada' })
    })
    expect(result.current.goals[0].title).toBe('Meta editada')
    expect(notify).toHaveBeenCalledWith('Objetivo "Meta editada" atualizado!', 'success')
  })

  it('alterna conclusão da meta e notifica erro em falha da API', async () => {
    const notify = vi.fn()
    const initialGoal = { id: 10, title: 'Meta 1', completed: false }
    let toggleCalls = 0

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const method = init.method || 'GET'
      if (url === '/api/goals' && method === 'GET') return jsonResponse([initialGoal])
      if (url === '/api/goals/10/toggle' && method === 'PATCH') {
        toggleCalls += 1
        return toggleCalls === 1
          ? jsonResponse({ ...initialGoal, completed: true })
          : jsonResponse({ message: 'Falha ao alternar.' }, 500)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    const { result } = renderHook(() =>
      useGoals({ isAuthenticated: true, userEmail: 'maria@email.com', notify })
    )
    await waitFor(() => expect(result.current.goals).toHaveLength(1))

    await act(async () => {
      await result.current.toggleGoal(result.current.goals[0])
    })
    expect(result.current.goals[0].completed).toBe(true)
    expect(notify).toHaveBeenCalledWith('🎉 Parabéns! Objetivo "Meta 1" concluído!', 'success')

    await act(async () => {
      await result.current.toggleGoal(result.current.goals[0])
    })
    expect(notify).toHaveBeenCalledWith('Falha ao alternar.', 'error')
  })

  it('exclui meta, aciona onGoalDeleted e limpa estado com resetGoals', async () => {
    const notify = vi.fn()
    const onGoalDeleted = vi.fn()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const method = init.method || 'GET'
      if (url === '/api/goals' && method === 'GET') {
        return jsonResponse([{ id: 10, title: 'Meta para excluir', completed: false }])
      }
      if (url === '/api/goals/10' && method === 'DELETE') {
        return jsonResponse(null, 204)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    const { result } = renderHook(() =>
      useGoals({ isAuthenticated: true, userEmail: 'maria@email.com', notify, onGoalDeleted })
    )
    await waitFor(() => expect(result.current.goals).toHaveLength(1))

    await act(async () => {
      await result.current.deleteGoal(10)
    })
    expect(result.current.goals).toEqual([])
    expect(onGoalDeleted).toHaveBeenCalledWith(10)
    expect(notify).toHaveBeenCalledWith('Objetivo "Meta para excluir" excluído.', 'info')

    act(() => {
      result.current.resetGoals()
    })
    expect(result.current.goals).toEqual([])
    expect(result.current.error).toBe('')
  })
})
