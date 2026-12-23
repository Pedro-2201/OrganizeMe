import { useCallback, useEffect, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import './App.css'
import Sidebar from './components/Sidebar'
import HomePage from './pages/HomePage'
import TasksPage from './pages/TasksPage'
import GoalsPage from './pages/GoalsPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import Toast from './components/Toast'
import ProtectedRoute from './routes/ProtectedRoute'
import { AuthProvider } from './contexts/AuthContext'
import { useAuth } from './hooks/useAuth'
import { apiFetch } from './services/api'

// ─── Helpers ────────────────────────────────────────────────────────────────

function getTodayFormatted() {
  return new Date()
    .toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
    .toUpperCase()
}

// ─── Layout Protegido ───────────────────────────────────────────────────────

function AppShell({ user, onLogout, pendingTasksCount, activeGoalsCount }) {
  return (
    <div className="app-shell">
      <Sidebar
        user={user}
        onLogout={onLogout}
        pendingTasksCount={pendingTasksCount}
        activeGoalsCount={activeGoalsCount}
      />
      <Outlet />
    </div>
  )
}

// ─── Conteúdo Principal ─────────────────────────────────────────────────────

function AppContent({ notify }) {
  const { user, isAuthenticated, login, register, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [tasks, setTasks] = useState([])
  const [goals, setGoals] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingGoals, setIsLoadingGoals] = useState(false)
  const [tasksLoadError, setTasksLoadError] = useState('')
  const [goalsLoadError, setGoalsLoadError] = useState('')
  const [tasksReloadKey, setTasksReloadKey] = useState(0)
  const [goalsReloadKey, setGoalsReloadKey] = useState(0)

  const todayDate = getTodayFormatted()
  const redirectAfterLogin = location.state?.from?.pathname || '/'

  const retryLoadTasks = useCallback(() => {
    setTasksReloadKey((current) => current + 1)
  }, [])

  const retryLoadGoals = useCallback(() => {
    setGoalsReloadKey((current) => current + 1)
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
          setTasksLoadError('')
        }
      } catch (requestError) {
        if (active && !requestError.isAuthError) {
          setTasksLoadError(requestError.message)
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
  }, [isAuthenticated, user?.email, tasksReloadKey])

  // Carrega goals quando autenticado (ou ao tentar novamente)
  useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    async function loadGoals() {
      setIsLoadingGoals(true)
      try {
        const data = await apiFetch('/api/goals', {
          defaultErrorMessage: 'Não foi possível carregar os objetivos.',
        })
        if (active && data) {
          setGoals(data)
          setGoalsLoadError('')
        }
      } catch (requestError) {
        if (active && !requestError.isAuthError) {
          setGoalsLoadError(requestError.message)
        }
      } finally {
        if (active) {
          setIsLoadingGoals(false)
        }
      }
    }
    loadGoals()
    return () => {
      active = false
    }
  }, [isAuthenticated, user?.email, goalsReloadKey])

  // ─── Auth ────────────────────────────────────────────────────────────────

  async function handleLogin(credentials) {
    const userData = await login(credentials)
    notify(`Bem-vindo de volta, ${userData.name.split(' ')[0]}!`, 'success')
    navigate(redirectAfterLogin, { replace: true })
  }

  async function handleRegister(userInfo) {
    await register(userInfo)
    notify('Conta criada com sucesso! Aproveite o OrganizeMe.', 'success')
    navigate('/', { replace: true })
  }

  async function handleLogout() {
    setTasks([])
    setGoals([])
    setTasksLoadError('')
    setGoalsLoadError('')
    await logout()
    notify('Você saiu da sua conta.', 'info')
  }

  // ─── Tasks ───────────────────────────────────────────────────────────────

  async function handleToggleTask(task) {
    const nextCompleted = !task.completed
    try {
      const savedTask = await apiFetch(`/api/tasks/${task.id}/toggle`, {
        method: 'PATCH',
        defaultErrorMessage: 'Não foi possível atualizar a task.',
      })
      setTasks((current) => current.map((item) => (item.id === savedTask.id ? savedTask : item)))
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
  }

  async function handleSaveTask(taskData) {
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
      isEdit ? `Task "${savedTask.title}" atualizada!` : `Task "${savedTask.title}" criada com sucesso!`,
      'success'
    )
  }

  async function handleDeleteTask(taskId) {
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
  }

  // ─── Goals ───────────────────────────────────────────────────────────────

  async function handleSaveGoal(goalData) {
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
      isEdit ? `Objetivo "${savedGoal.title}" atualizado!` : `Objetivo "${savedGoal.title}" criado com sucesso!`,
      'success'
    )
  }

  async function handleToggleGoal(goal) {
    const nextCompleted = !goal.completed
    try {
      const savedGoal = await apiFetch(`/api/goals/${goal.id}/toggle`, {
        method: 'PATCH',
        defaultErrorMessage: 'Não foi possível atualizar o objetivo.',
      })
      setGoals((current) => current.map((item) => (item.id === savedGoal.id ? savedGoal : item)))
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
  }

  async function handleDeleteGoal(goalId) {
    const goalToDelete = goals.find((g) => g.id === goalId)
    try {
      await apiFetch(`/api/goals/${goalId}`, {
        method: 'DELETE',
        defaultErrorMessage: 'Não foi possível excluir o objetivo.',
      })
      setGoals((current) => current.filter((item) => item.id !== goalId))
      setTasks((current) =>
        current.map((t) => (t.goal?.id === goalId ? { ...t, goal: null } : t))
      )
      notify(
        goalToDelete ? `Objetivo "${goalToDelete.title}" excluído.` : 'Objetivo excluído.',
        'info'
      )
    } catch (requestError) {
      if (requestError.isAuthError) return
      notify(requestError.message, 'error')
    }
  }

  // ─── Rotas ───────────────────────────────────────────────────────────────

  return (
    <Routes>
      <Route
        path="/login"
        element={
          isAuthenticated ? (
            <Navigate to={redirectAfterLogin} replace />
          ) : (
            <LoginPage onLogin={handleLogin} />
          )
        }
      />
      <Route
        path="/register"
        element={
          isAuthenticated ? (
            <Navigate to="/" replace />
          ) : (
            <RegisterPage onRegister={handleRegister} />
          )
        }
      />

      <Route element={<ProtectedRoute />}>
        <Route
          element={
            <AppShell
              user={user}
              onLogout={handleLogout}
              pendingTasksCount={tasks.filter((t) => !t.completed).length}
              activeGoalsCount={goals.filter((g) => !g.completed).length}
            />
          }
        >
          <Route
            path="/"
            element={
              <HomePage
                user={user}
                tasks={tasks}
                goals={goals}
                isLoading={isLoading}
                tasksError={tasksLoadError}
                goalsError={goalsLoadError}
                onRetryTasks={retryLoadTasks}
                onRetryGoals={retryLoadGoals}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
                todayDate={todayDate}
              />
            }
          />
          <Route
            path="/tasks"
            element={
              <TasksPage
                tasks={tasks}
                goals={goals}
                isLoading={isLoading}
                error={tasksLoadError}
                onRetry={retryLoadTasks}
                onToggleTask={handleToggleTask}
                onCreateTask={handleSaveTask}
                onDeleteTask={handleDeleteTask}
                todayDate={todayDate}
              />
            }
          />
          <Route
            path="/goals"
            element={
              <GoalsPage
                goals={goals}
                tasks={tasks}
                isLoading={isLoadingGoals}
                error={goalsLoadError}
                onRetry={retryLoadGoals}
                onCreateGoal={handleSaveGoal}
                onToggleGoal={handleToggleGoal}
                onDeleteGoal={handleDeleteGoal}
                todayDate={todayDate}
              />
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

// ─── App ─────────────────────────────────────────────────────────────────────

function App() {
  const navigate = useNavigate()
  const [toasts, setToasts] = useState([])

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback((message, type = 'success', duration) => {
    const id = Date.now() + Math.random().toString(36).slice(2, 6)
    setToasts((current) => [...current.slice(-4), { id, message, type, duration }])
  }, [])

  const handleNavigate = useCallback((path) => {
    navigate(path, { replace: true })
  }, [navigate])

  const handleSessionExpired = useCallback((reason) => {
    notify(reason, 'info')
  }, [notify])

  return (
    <AuthProvider onSessionExpired={handleSessionExpired} onNavigate={handleNavigate}>
      <AppContent notify={notify} />
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </AuthProvider>
  )
}

export default App
