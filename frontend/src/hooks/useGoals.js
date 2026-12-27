import { useCallback, useEffect, useState } from 'react'
import * as goalsService from '../services/goals'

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
        const data = await goalsService.listGoals()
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
      const savedGoal = isEdit
        ? await goalsService.updateGoal(goalData.id, goalData)
        : await goalsService.createGoal(goalData)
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
        const savedGoal = await goalsService.toggleGoal(goal.id)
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
        await goalsService.deleteGoal(goalId)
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
