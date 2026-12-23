import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/api'
import LoginPage from './LoginPage'

function renderLoginPage(props = {}) {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage onLogin={vi.fn()} {...props} />} />
        <Route path="/register" element={<div>Página de Cadastro</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('LoginPage', () => {
  it('alterna a visibilidade da senha ao clicar no botão de exibir/ocultar', async () => {
    const user = userEvent.setup()
    renderLoginPage()

    const passwordInput = screen.getByLabelText('Senha')
    expect(passwordInput).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Exibir senha' }))
    expect(passwordInput).toHaveAttribute('type', 'text')

    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(passwordInput).toHaveAttribute('type', 'password')
  })

  it('exibe erros locais por campo e não chama onLogin ao submeter formulário vazio', () => {
    const onLogin = vi.fn()
    const { container } = renderLoginPage({ onLogin })

    const form = container.querySelector('form')
    fireEvent.submit(form)

    expect(screen.getByText('O e-mail é obrigatório.')).toBeInTheDocument()
    expect(screen.getByText('A senha é obrigatória.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Senha')).toHaveAttribute('aria-invalid', 'true')
    expect(onLogin).not.toHaveBeenCalled()
  })

  it('envia credenciais normalizadas (trim no e-mail) e rememberMe ao submeter', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockResolvedValue({ name: 'Maria Silva', email: 'maria@email.com' })
    renderLoginPage({ onLogin })

    await user.type(screen.getByLabelText('Email'), '  maria@email.com  ')
    await user.type(screen.getByLabelText('Senha'), 'Senha@123')
    await user.click(screen.getByLabelText('Manter conectado neste navegador'))
    await user.click(screen.getByRole('button', { name: 'Entrar no Workspace' }))

    expect(onLogin).toHaveBeenCalledTimes(1)
    expect(onLogin).toHaveBeenCalledWith({
      email: 'maria@email.com',
      password: 'Senha@123',
      rememberMe: true,
    })
  })

  it('exibe fieldErrors da API abaixo do campo e limpa o erro ao editar', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockRejectedValue(
      new ApiError('Erro de validação', 400, {
        fieldErrors: { email: 'Email inválido' },
      })
    )
    renderLoginPage({ onLogin })

    await user.type(screen.getByLabelText('Email'), 'invalido')
    await user.type(screen.getByLabelText('Senha'), 'Senha@123')
    fireEvent.submit(screen.getByRole('button', { name: 'Entrar no Workspace' }).closest('form'))

    expect(await screen.findByText('Email inválido')).toBeInTheDocument()
    const emailInput = screen.getByLabelText('Email')
    expect(emailInput).toHaveAttribute('aria-invalid', 'true')

    await user.type(emailInput, '@email.com')
    expect(emailInput).toHaveAttribute('aria-invalid', 'false')
  })

  it('exibe alerta geral (InlineAlert) quando onLogin falha com erro genérico', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockRejectedValue(new ApiError('Email ou senha incorretos.', 401))
    renderLoginPage({ onLogin })

    await user.type(screen.getByLabelText('Email'), 'maria@email.com')
    await user.type(screen.getByLabelText('Senha'), 'Errada123')
    await user.click(screen.getByRole('button', { name: 'Entrar no Workspace' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Email ou senha incorretos.')
  })

  it('navega para /register ao clicar no link "Cadastre-se gratuitamente"', async () => {
    const user = userEvent.setup()
    renderLoginPage()

    const link = screen.getByRole('link', { name: 'Cadastre-se gratuitamente' })
    expect(link).toHaveAttribute('href', '/register')

    await user.click(link)
    expect(screen.getByText('Página de Cadastro')).toBeInTheDocument()
  })
})
