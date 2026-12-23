import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../hooks/useAuth'
import ProtectedRoute from './ProtectedRoute'

function renderWithAuth(authValue, initialEntry = '/tasks') {
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<div>Tela de Login</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/tasks" element={<div>Conteúdo Protegido</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
}

describe('ProtectedRoute', () => {
  it('exibe estado de carregamento enquanto verifica a sessão', () => {
    renderWithAuth({
      isAuthenticated: false,
      isCheckingAuth: true,
      user: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    })

    expect(screen.getByText('Verificando sessão...')).toBeInTheDocument()
    expect(screen.queryByText('Conteúdo Protegido')).not.toBeInTheDocument()
    expect(screen.queryByText('Tela de Login')).not.toBeInTheDocument()
  })

  it('redireciona para /login quando o usuário não está autenticado', () => {
    renderWithAuth({
      isAuthenticated: false,
      isCheckingAuth: false,
      user: null,
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    })

    expect(screen.getByText('Tela de Login')).toBeInTheDocument()
    expect(screen.queryByText('Conteúdo Protegido')).not.toBeInTheDocument()
  })

  it('renderiza o conteúdo da rota filha quando autenticado', () => {
    renderWithAuth({
      isAuthenticated: true,
      isCheckingAuth: false,
      user: { name: 'Maria Silva', email: 'maria@email.com' },
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
    })

    expect(screen.getByText('Conteúdo Protegido')).toBeInTheDocument()
    expect(screen.queryByText('Tela de Login')).not.toBeInTheDocument()
  })
})
