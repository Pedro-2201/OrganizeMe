import { useCallback, useState } from 'react'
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
import { useGoals } from './hooks/useGoals'
import { useTasks } from './hooks/useTasks'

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

  const {
    tasks,
    isLoading: isLoadingTasks,
    error: tasksLoadError,
    pendingTasksCount,
    retryLoadTasks,
    saveTask,
    toggleTask,
    deleteTask,
    unlinkGoal,
    resetTasks,
  } = useTasks({ isAuthenticated, userEmail: user?.email, notify })

  const {
    goals,
    isLoading: isLoadingGoals,
    error: goalsLoadError,
    activeGoalsCount,
    retryLoadGoals,
    saveGoal,
    toggleGoal,
    deleteGoal,
    resetGoals,
  } = useGoals({
    isAuthenticated,
    userEmail: user?.email,
    notify,
    onGoalDeleted: unlinkGoal,
  })

  const todayDate = getTodayFormatted()
  const redirectAfterLogin = location.state?.from?.pathname || '/'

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
    resetTasks()
    resetGoals()
    await logout()
    notify('Você saiu da sua conta.', 'info')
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
              pendingTasksCount={pendingTasksCount}
              activeGoalsCount={activeGoalsCount}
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
                isLoading={isLoadingTasks}
                tasksError={tasksLoadError}
                goalsError={goalsLoadError}
                onRetryTasks={retryLoadTasks}
                onRetryGoals={retryLoadGoals}
                onToggleTask={toggleTask}
                onDeleteTask={deleteTask}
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
                isLoading={isLoadingTasks}
                error={tasksLoadError}
                onRetry={retryLoadTasks}
                onToggleTask={toggleTask}
                onCreateTask={saveTask}
                onDeleteTask={deleteTask}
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
                onCreateGoal={saveGoal}
                onToggleGoal={toggleGoal}
                onDeleteGoal={deleteGoal}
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
