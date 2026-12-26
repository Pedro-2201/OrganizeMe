import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../services/api'

/**
 * Gerencia o estado e as operações CRUD de tarefas (Tasks) do usuário autenticado.
 */
export function useTasks({ isAuthenticated, userEmail, notify }) {
  const [tasks, setTasks] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const retryLoadTasks = useCallback(() => {
    setReloadKey((current) => current + 1)
  }, [])

  // Carrega tasks quando autenticado (ou ao tentar novamente)
  useEffect(() => {
    if (!isAuthenticated) return
    let active = true

    async function loadTasks() {
      setIsLoading(true)
      try {
        const data = await apiFetch('/api/tasks', {
          defaultErrorMessage: 'Não foi possível carregar as tasks.',
        })
        if (active && data) {
          setTasks(data)
          setError('')
        }
      } catch (requestError) {
        if (active && !requestError.isAuthError) {
          setError(requestError.message)
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadTasks()
    return () => {
      active = false
    }
  }, [isAuthenticated, userEmail, reloadKey])

  const saveTask = useCallback(
    async (taskData) => {
      const isEdit = Boolean(taskData.id)
      const endpoint = isEdit ? `/api/tasks/${taskData.id}` : '/api/tasks'
      const method = isEdit ? 'PUT' : 'POST'
      const savedTask = await apiFetch(endpoint, {
        method,
        body: JSON.stringify(taskData),
        defaultErrorMessage: 'Não foi possível salvar a task.',
      })
      setTasks((current) => {
        const exists = current.some((item) => item.id === savedTask.id)
        return exists
          ? current.map((item) => (item.id === savedTask.id ? savedTask : item))
          : [savedTask, ...current]
      })
      notify(
        isEdit
          ? `Task "${savedTask.title}" atualizada!`
          : `Task "${savedTask.title}" criada com sucesso!`,
        'success'
      )
      return savedTask
    },
    [notify]
  )

  const toggleTask = useCallback(
    async (task) => {
      const nextCompleted = !task.completed
      try {
        const savedTask = await apiFetch(`/api/tasks/${task.id}/toggle`, {
          method: 'PATCH',
          defaultErrorMessage: 'Não foi possível atualizar a task.',
        })
        setTasks((current) =>
          current.map((item) => (item.id === savedTask.id ? savedTask : item))
        )
        notify(
          nextCompleted
            ? `✓ "${task.title}" marcada como concluída!`
            : `Task "${task.title}" reaberta.`,
          'success'
        )
      } catch (requestError) {
        if (requestError.isAuthError) return
        notify(requestError.message, 'error')
      }
    },
    [notify]
  )

  const deleteTask = useCallback(
    async (taskId) => {
      const taskToDelete = tasks.find((t) => t.id === taskId)
      try {
        await apiFetch(`/api/tasks/${taskId}`, {
          method: 'DELETE',
          defaultErrorMessage: 'Não foi possível excluir a task.',
        })
        setTasks((current) => current.filter((item) => item.id !== taskId))
        notify(
          taskToDelete ? `Task "${taskToDelete.title}" excluída.` : 'Task excluída com sucesso.',
          'info'
        )
      } catch (requestError) {
        if (requestError.isAuthError) return
        notify(requestError.message, 'error')
      }
    },
    [tasks, notify]
  )

  const unlinkGoal = useCallback((goalId) => {
    setTasks((current) =>
      current.map((task) => (task.goal?.id === goalId ? { ...task, goal: null } : task))
    )
  }, [])

  const resetTasks = useCallback(() => {
    setTasks([])
    setError('')
  }, [])

  const pendingTasksCount = tasks.filter((task) => !task.completed).length

  return {
    tasks,
    isLoading,
    error,
    pendingTasksCount,
    retryLoadTasks,
    saveTask,
    toggleTask,
    deleteTask,
    unlinkGoal,
    resetTasks,
  }
}
