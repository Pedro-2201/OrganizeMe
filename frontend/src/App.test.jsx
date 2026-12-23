import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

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

function renderApp(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <App />
    </MemoryRouter>
  )
}

describe('App — Roteamento declarativo, Login, Tasks e Goals', () => {
  it('redireciona rota protegida (/tasks) para /login e retorna após autenticação', async () => {
    const user = userEvent.setup()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input)
      const method = init.method || 'GET'

      if (url === '/api/auth/me' && method === 'GET') {
        return jsonResponse({ message: 'Não autenticado' }, 401)
      }
      if (url === '/api/auth/refresh' && method === 'POST') {
        return jsonResponse({ message: 'Refresh inválido' }, 401)
      }
      if (url === '/api/auth/login' && method === 'POST') {
        return jsonResponse({ name: 'Maria Silva', email: 'maria@email.com' }, 200)
      }
      if (url === '/api/tasks' && method === 'GET') {
        return jsonResponse([
          { id: 1, title: 'Task inicial', completed: false, priority: 'MEDIUM', goal: null },
        ])
      }
      if (url === '/api/goals' && method === 'GET') {
        return jsonResponse([
          { id: 10, title: 'Objetivo inicial', completed: false, targetDate: null },
        ])
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    renderApp(['/tasks'])

    expect(await screen.findByText('Bem-vindo de volta')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Email'), 'maria@email.com')
    await user.type(screen.getByLabelText('Senha'), 'Senha@123')
    await user.click(screen.getByRole('button', { name: 'Entrar no Workspace' }))

    expect(await screen.findByRole('heading', { name: 'Minhas tasks' })).toBeInTheDocument()
    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(await screen.findByText('Bem-vindo de volta, Maria!')).toBeInTheDocument()

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ email: 'maria@email.com', password: 'Senha@123' }),
      })
    )
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/tasks',
      expect.objectContaining({ credentials: 'include' })
    )
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/goals',
      expect.objectContaining({ credentials: 'include' })
    )
  })

  it('executa fluxo integrado de criar, concluir e excluir uma task em /tasks', async () => {
    const user = userEvent.setup()

    const createdTask = {
      id: 101,
      title: 'Escrever testes do OrganizeMe',
      description: 'Fluxo integrado',
      completed: false,
      priority: 'HIGH',
      estimatedMinutes: 30,
      spentMinutes: 0,
      goal: null,
    }

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input)
      const method = init.method || 'GET'

      if (url === '/api/auth/me' && method === 'GET') {
        return jsonResponse({ name: 'Maria Silva', email: 'maria@email.com' })
      }
      if (url === '/api/tasks' && method === 'GET') {
        return jsonResponse([])
      }
      if (url === '/api/goals' && method === 'GET') {
        return jsonResponse([])
      }
      if (url === '/api/tasks' && method === 'POST') {
        return jsonResponse(createdTask, 201)
      }
      if (url === '/api/tasks/101/toggle' && method === 'PATCH') {
        return jsonResponse({ ...createdTask, completed: true })
      }
      if (url === '/api/tasks/101' && method === 'DELETE') {
        return jsonResponse(null, 204)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    renderApp(['/tasks'])

    expect(await screen.findByRole('heading', { name: 'Minhas tasks' })).toBeInTheDocument()

    // Criar task
    await user.click(screen.getByRole('button', { name: /Nova task/i }))
    await user.type(screen.getByLabelText('Título'), 'Escrever testes do OrganizeMe')
    await user.click(screen.getByRole('button', { name: 'Adicionar task' }))

    expect(await screen.findByText('Escrever testes do OrganizeMe')).toBeInTheDocument()
    expect(
      await screen.findByText('Task "Escrever testes do OrganizeMe" criada com sucesso!')
    ).toBeInTheDocument()

    // Concluir task
    await user.click(
      screen.getByRole('button', { name: 'Concluir Escrever testes do OrganizeMe' })
    )
    expect(
      await screen.findByRole('button', { name: 'Reabrir Escrever testes do OrganizeMe' })
    ).toBeInTheDocument()

    // Excluir task
    await user.click(
      screen.getByRole('button', { name: 'Excluir Escrever testes do OrganizeMe' })
    )
    const confirmDialog = screen.getByRole('alertdialog')
    await user.click(within(confirmDialog).getByRole('button', { name: 'Excluir' }))

    expect(
      await screen.findByText('Task "Escrever testes do OrganizeMe" excluída.')
    ).toBeInTheDocument()
    expect(screen.queryByText('Escrever testes do OrganizeMe')).not.toBeInTheDocument()

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/tasks',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    )
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/tasks/101/toggle',
      expect.objectContaining({ method: 'PATCH', credentials: 'include' })
    )
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/tasks/101',
      expect.objectContaining({ method: 'DELETE', credentials: 'include' })
    )
  })

  it('executa fluxo integrado de criar, concluir e excluir um objetivo em /goals', async () => {
    const user = userEvent.setup()

    const createdGoal = {
      id: 202,
      title: 'Concluir Fase 1 do Roadmap',
      description: 'Cobertura de testes',
      targetDate: '2026-12-31',
      completed: false,
    }

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input)
      const method = init.method || 'GET'

      if (url === '/api/auth/me' && method === 'GET') {
        return jsonResponse({ name: 'Maria Silva', email: 'maria@email.com' })
      }
      if (url === '/api/tasks' && method === 'GET') {
        return jsonResponse([])
      }
      if (url === '/api/goals' && method === 'GET') {
        return jsonResponse([])
      }
      if (url === '/api/goals' && method === 'POST') {
        return jsonResponse(createdGoal, 201)
      }
      if (url === '/api/goals/202/toggle' && method === 'PATCH') {
        return jsonResponse({ ...createdGoal, completed: true })
      }
      if (url === '/api/goals/202' && method === 'DELETE') {
        return jsonResponse(null, 204)
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    renderApp(['/goals'])

    expect(await screen.findByRole('heading', { name: 'Meus objetivos' })).toBeInTheDocument()

    // Criar objetivo
    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }))
    await user.type(screen.getByLabelText('Título'), 'Concluir Fase 1 do Roadmap')
    await user.click(screen.getByRole('button', { name: 'Criar objetivo' }))

    expect(await screen.findByText('Concluir Fase 1 do Roadmap')).toBeInTheDocument()
    expect(
      await screen.findByText('Objetivo "Concluir Fase 1 do Roadmap" criado com sucesso!')
    ).toBeInTheDocument()

    // Concluir objetivo
    await user.click(
      screen.getByRole('button', { name: 'Concluir Concluir Fase 1 do Roadmap' })
    )
    expect(
      await screen.findByRole('button', { name: 'Reabrir Concluir Fase 1 do Roadmap' })
    ).toBeInTheDocument()

    // Excluir objetivo
    await user.click(
      screen.getByRole('button', { name: 'Excluir Concluir Fase 1 do Roadmap' })
    )
    const confirmDialog = screen.getByRole('alertdialog')
    await user.click(within(confirmDialog).getByRole('button', { name: 'Excluir' }))

    expect(
      await screen.findByText('Objetivo "Concluir Fase 1 do Roadmap" excluído.')
    ).toBeInTheDocument()
    expect(screen.queryByText('Concluir Fase 1 do Roadmap')).not.toBeInTheDocument()

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/goals',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    )
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/goals/202/toggle',
      expect.objectContaining({ method: 'PATCH', credentials: 'include' })
    )
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/goals/202',
      expect.objectContaining({ method: 'DELETE', credentials: 'include' })
    )
  })

  it('restaura sessão automaticamente via /api/auth/refresh quando /api/auth/me retorna 401', async () => {
    let meCalls = 0
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input)
      const method = init.method || 'GET'

      if (url === '/api/auth/me' && method === 'GET') {
        meCalls += 1
        return meCalls === 1
          ? jsonResponse({ message: 'Access token expirado' }, 401)
          : jsonResponse({ name: 'Maria Silva', email: 'maria@email.com' }, 200)
      }
      if (url === '/api/auth/refresh' && method === 'POST') {
        return jsonResponse({ token: 'new-access', name: 'Maria Silva', email: 'maria@email.com' }, 200)
      }
      if (url === '/api/tasks' && method === 'GET') {
        return jsonResponse([])
      }
      if (url === '/api/goals' && method === 'GET') {
        return jsonResponse([])
      }
      throw new Error(`Chamada inesperada: ${method} ${url}`)
    })

    renderApp(['/'])

    expect(await screen.findByText('Maria Silva')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/auth/refresh',
      expect.objectContaining({ method: 'POST', credentials: 'include' })
    )
    expect(meCalls).toBe(2)
  })

  it('navega com URLs limpas pela Sidebar atualizando aria-current="page"', async () => {
    const user = userEvent.setup()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url === '/api/auth/me') {
        return jsonResponse({ name: 'Maria Silva', email: 'maria@email.com' })
      }
      if (url === '/api/tasks' || url === '/api/goals') {
        return jsonResponse([])
      }
      throw new Error(`Chamada inesperada: ${url}`)
    })

    renderApp(['/'])

    const navHome = await screen.findByRole('link', { name: 'Visão geral' })
    const navTasks = screen.getByRole('link', { name: 'Minhas tasks' })
    const navGoals = screen.getByRole('link', { name: 'Objetivos' })

    expect(navHome).toHaveAttribute('aria-current', 'page')
    expect(navTasks).toHaveAttribute('href', '/tasks')
    expect(navGoals).toHaveAttribute('href', '/goals')

    await user.click(navTasks)
    expect(await screen.findByRole('heading', { name: 'Minhas tasks' })).toBeInTheDocument()
    expect(navTasks).toHaveAttribute('aria-current', 'page')
    expect(navHome).not.toHaveAttribute('aria-current')

    await user.click(navGoals)
    expect(await screen.findByRole('heading', { name: 'Meus objetivos' })).toBeInTheDocument()
    expect(navGoals).toHaveAttribute('aria-current', 'page')
  })
})
