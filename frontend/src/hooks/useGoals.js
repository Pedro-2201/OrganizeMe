import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../services/api'

/**
 * Gerencia o estado e as operações CRUD de objetivos (Goals) do usuário autenticado.
 */
export function useGoals({ isAuthenticated, userEmail, notify, onGoalDeleted }) {
  const [goals, setGoals] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const retryLoadGoals = useCallback(() => {
    setReloadKey((current) => current + 1)
  }, [])

  // Carrega goals quando autenticado (ou ao tentar novamente)
  useEffect(() => {
    if (!isAuthenticated) return
    let active = true

    async function loadGoals() {
      setIsLoading(true)
      try {
        const data = await apiFetch('/api/goals', {
          defaultErrorMessage: 'Não foi possível carregar os objetivos.',
        })
        if (active && data) {
          setGoals(data)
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

    loadGoals()
    return () => {
      active = false
    }
  }, [isAuthenticated, userEmail, reloadKey])

  const saveGoal = useCallback(
    async (goalData) => {
      const isEdit = Boolean(goalData.id)
      const endpoint = isEdit ? `/api/goals/${goalData.id}` : '/api/goals'
      const method = isEdit ? 'PUT' : 'POST'
      const savedGoal = await apiFetch(endpoint, {
        method,
        body: JSON.stringify(goalData),
        defaultErrorMessage: 'Não foi possível salvar o objetivo.',
      })
      setGoals((current) => {
        const exists = current.some((item) => item.id === savedGoal.id)
        return exists
          ? current.map((item) => (item.id === savedGoal.id ? savedGoal : item))
          : [savedGoal, ...current]
      })
      notify(
        isEdit
          ? `Objetivo "${savedGoal.title}" atualizado!`
          : `Objetivo "${savedGoal.title}" criado com sucesso!`,
        'success'
      )
      return savedGoal
    },
    [notify]
  )

  const toggleGoal = useCallback(
    async (goal) => {
      const nextCompleted = !goal.completed
      try {
        const savedGoal = await apiFetch(`/api/goals/${goal.id}/toggle`, {
          method: 'PATCH',
          defaultErrorMessage: 'Não foi possível atualizar o objetivo.',
        })
        setGoals((current) =>
          current.map((item) => (item.id === savedGoal.id ? savedGoal : item))
        )
        notify(
          nextCompleted
            ? `🎉 Parabéns! Objetivo "${goal.title}" concluído!`
            : `Objetivo "${goal.title}" reativado.`,
          'success'
        )
      } catch (requestError) {
        if (requestError.isAuthError) return
        notify(requestError.message, 'error')
      }
    },
    [notify]
  )

  const deleteGoal = useCallback(
    async (goalId) => {
      const goalToDelete = goals.find((g) => g.id === goalId)
      try {
        await apiFetch(`/api/goals/${goalId}`, {
          method: 'DELETE',
          defaultErrorMessage: 'Não foi possível excluir o objetivo.',
        })
        setGoals((current) => current.filter((item) => item.id !== goalId))
        onGoalDeleted?.(goalId)
        notify(
          goalToDelete ? `Objetivo "${goalToDelete.title}" excluído.` : 'Objetivo excluído.',
          'info'
        )
      } catch (requestError) {
        if (requestError.isAuthError) return
        notify(requestError.message, 'error')
      }
    },
    [goals, notify, onGoalDeleted]
  )

  const resetGoals = useCallback(() => {
    setGoals([])
    setError('')
  }, [])

  const activeGoalsCount = goals.filter((goal) => !goal.completed).length

  return {
    goals,
    isLoading,
    error,
    activeGoalsCount,
    retryLoadGoals,
    saveGoal,
    toggleGoal,
    deleteGoal,
    resetGoals,
  }
}
