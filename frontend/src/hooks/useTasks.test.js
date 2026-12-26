import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useTasks } from './useTasks'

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

describe('useTasks', () => {
  it('carrega tarefas quando autenticado, calcula pendingTasksCount e recarrega via retryLoadTasks', async () => {
    const notify = vi.fn()
    let getCalls = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (url === '/api/tasks') {
        getCalls += 1
        if (getCalls === 1) {
          return jsonResponse({ message: 'Falha temporária.' }, 500)
        }
        return jsonResponse([
          { id: 1, title: 'Task pendente', completed: false, goal: null },
          { id: 2, title: 'Task concluída', completed: true, goal: null },
        ])
      }
      throw new Error(`Chamada inesperada: ${url}`)
    })

    const { result } = renderHook(() =>
      useTasks({ isAuthenticated: true, userEmail: 'maria@email.com', notify })
    )

    await waitFor(() => expect(result.current.error).toBe('Falha temporária.'))
    expect(result.current.tasks).toEqual([])

    act(() => {
      result.current.retryLoadTasks()
    })

    await waitFor(() => expect(result.current.tasks).toHaveLength(2))
    expect(result.current.error).toBe('')
    expect(result.current.pendingTasksCount).toBe(1)
  })

  it('cria (POST) e atualiza (PUT) tarefas notificando sucesso', async () => {
    const notify = vi.fn()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const method = init.method || 'GET'
      if (url === '/api/tasks' && method === 'GET') return jsonResponse([])
      if (url === '/api/tasks' && method === 'POST') {
        return jsonResponse({ id: 10, title: 'Nova task', completed: false, goal: null }, 201)
      }
      if (url === '/api/tasks/10' && method === 'PUT') {
        return jsonResponse({ id: 10, title: 'Task editada', completed: false, goal: null }, 200)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    const { result } = renderHook(() =>
      useTasks({ isAuthenticated: true, userEmail: 'maria@email.com', notify })
    )
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await act(async () => {
      await result.current.saveTask({ title: 'Nova task' })
    })
    expect(result.current.tasks).toHaveLength(1)
    expect(notify).toHaveBeenCalledWith('Task "Nova task" criada com sucesso!', 'success')

    await act(async () => {
      await result.current.saveTask({ id: 10, title: 'Task editada' })
    })
    expect(result.current.tasks[0].title).toBe('Task editada')
    expect(notify).toHaveBeenCalledWith('Task "Task editada" atualizada!', 'success')
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/tasks/10',
      expect.objectContaining({ method: 'PUT', credentials: 'include' })
    )
  })

  it('alterna conclusão e notifica erro quando a API falha (ignorando isAuthError)', async () => {
    const notify = vi.fn()
    const initialTask = { id: 1, title: 'Task 1', completed: false, goal: null }
    let toggleCalls = 0

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const method = init.method || 'GET'
      if (url === '/api/tasks' && method === 'GET') return jsonResponse([initialTask])
      if (url === '/api/tasks/1/toggle' && method === 'PATCH') {
        toggleCalls += 1
        return toggleCalls === 1
          ? jsonResponse({ ...initialTask, completed: true })
          : jsonResponse({ message: 'Erro ao atualizar.' }, 500)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    const { result } = renderHook(() =>
      useTasks({ isAuthenticated: true, userEmail: 'maria@email.com', notify })
    )
    await waitFor(() => expect(result.current.tasks).toHaveLength(1))

    await act(async () => {
      await result.current.toggleTask(result.current.tasks[0])
    })
    expect(result.current.tasks[0].completed).toBe(true)
    expect(notify).toHaveBeenCalledWith('✓ "Task 1" marcada como concluída!', 'success')

    await act(async () => {
      await result.current.toggleTask(result.current.tasks[0])
    })
    expect(notify).toHaveBeenCalledWith('Erro ao atualizar.', 'error')
  })

  it('exclui tarefa, desvincula meta com unlinkGoal e limpa estado com resetTasks', async () => {
    const notify = vi.fn()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const method = init.method || 'GET'
      if (url === '/api/tasks' && method === 'GET') {
        return jsonResponse([
          { id: 1, title: 'Task A', completed: false, goal: { id: 99, title: 'Meta X' } },
          { id: 2, title: 'Task B', completed: false, goal: { id: 88, title: 'Meta Y' } },
        ])
      }
      if (url === '/api/tasks/2' && method === 'DELETE') {
        return jsonResponse(null, 204)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    const { result } = renderHook(() =>
      useTasks({ isAuthenticated: true, userEmail: 'maria@email.com', notify })
    )
    await waitFor(() => expect(result.current.tasks).toHaveLength(2))

    act(() => {
      result.current.unlinkGoal(99)
    })
    expect(result.current.tasks.find((t) => t.id === 1).goal).toBeNull()
    expect(result.current.tasks.find((t) => t.id === 2).goal).toEqual({ id: 88, title: 'Meta Y' })

    await act(async () => {
      await result.current.deleteTask(2)
    })
    expect(result.current.tasks).toHaveLength(1)
    expect(notify).toHaveBeenCalledWith('Task "Task B" excluída.', 'info')

    act(() => {
      result.current.resetTasks()
    })
    expect(result.current.tasks).toEqual([])
    expect(result.current.error).toBe('')
  })
})
