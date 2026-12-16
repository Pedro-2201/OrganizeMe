import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/api'
import GoalsPage from './GoalsPage'

const sampleGoals = [
  {
    id: 10,
    title: 'Dominar Spring Boot',
    description: 'Concluir testes e deploy',
    targetDate: '2026-12-31',
    completed: false,
  },
  {
    id: 11,
    title: 'Configurar Docker',
    description: 'Subir stack completa',
    targetDate: null,
    completed: true,
  },
]

const linkedTasks = [
  { id: 1, title: 'Task 1', completed: true, goal: { id: 10, title: 'Dominar Spring Boot' } },
  { id: 2, title: 'Task 2', completed: false, goal: { id: 10, title: 'Dominar Spring Boot' } },
]

function renderGoalsPage(overrides = {}) {
  const props = {
    goals: sampleGoals,
    tasks: linkedTasks,
    isLoading: false,
    error: '',
    onRetry: vi.fn(),
    onCreateGoal: vi.fn().mockResolvedValue(undefined),
    onToggleGoal: vi.fn(),
    onDeleteGoal: vi.fn(),
    todayDate: 'QUARTA-FEIRA, 16 DE DEZEMBRO',
    ...overrides,
  }
  return { ...render(<GoalsPage {...props} />), props }
}

describe('GoalsPage', () => {
  it('renderiza objetivos, resumo numérico e progresso das tasks vinculadas', () => {
    renderGoalsPage()

    expect(screen.getByText('Dominar Spring Boot')).toBeInTheDocument()
    expect(screen.getByText('Configurar Docker')).toBeInTheDocument()
    expect(screen.getByText(/1\/2 tasks \(50%\)/)).toBeInTheDocument()

    const summary = screen.getByLabelText('Resumo dos objetivos')
    expect(within(summary).getByText('50%')).toBeInTheDocument()
    expect(within(summary).getAllByText('1')).toHaveLength(2)
  })

  it('filtra objetivos por status (Ativas / Concluídas) e busca textual', async () => {
    const user = userEvent.setup()
    renderGoalsPage()

    await user.click(screen.getByRole('button', { name: 'Ativas' }))
    expect(screen.getByText('Dominar Spring Boot')).toBeInTheDocument()
    expect(screen.queryByText('Configurar Docker')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Concluídas' }))
    expect(screen.queryByText('Dominar Spring Boot')).not.toBeInTheDocument()
    expect(screen.getByText('Configurar Docker')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Todas' }))
    await user.type(screen.getByLabelText('Buscar objetivos'), 'Docker')
    expect(screen.queryByText('Dominar Spring Boot')).not.toBeInTheDocument()
    expect(screen.getByText('Configurar Docker')).toBeInTheDocument()
  })

  it('cria novo objetivo pelo modal enviando o payload esperado e fecha o modal', async () => {
    const user = userEvent.setup()
    const onCreateGoal = vi.fn().mockResolvedValue(undefined)
    renderGoalsPage({ onCreateGoal })

    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Título'), 'Aprender Vitest')
    await user.type(screen.getByLabelText(/Descrição/), 'Cobrir páginas principais')
    fireEvent.change(screen.getByLabelText(/Prazo limite/), {
      target: { value: '2026-12-31' },
    })

    await user.click(screen.getByRole('button', { name: 'Criar objetivo' }))

    expect(onCreateGoal).toHaveBeenCalledTimes(1)
    expect(onCreateGoal).toHaveBeenCalledWith({
      title: 'Aprender Vitest',
      description: 'Cobrir páginas principais',
      targetDate: '2026-12-31',
      completed: false,
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('valida título obrigatório localmente e exibe fieldErrors da API mantendo o modal aberto', async () => {
    const user = userEvent.setup()
    const onCreateGoal = vi.fn().mockRejectedValue(
      new ApiError('Erro de validação', 400, {
        fieldErrors: { title: 'O título deve ter no máximo 150 caracteres' },
      })
    )
    renderGoalsPage({ onCreateGoal })

    await user.click(screen.getByRole('button', { name: /Novo objetivo/i }))
    const form = screen.getByRole('dialog').querySelector('form')

    fireEvent.submit(form)
    expect(screen.getByText('O título do objetivo é obrigatório.')).toBeInTheDocument()
    expect(onCreateGoal).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Título'), 'Objetivo com erro de API')
    await user.click(screen.getByRole('button', { name: 'Criar objetivo' }))

    expect(
      await screen.findByText('O título deve ter no máximo 150 caracteres')
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('edita um objetivo existente enviando o id no payload para onCreateGoal', async () => {
    const user = userEvent.setup()
    const onCreateGoal = vi.fn().mockResolvedValue(undefined)
    renderGoalsPage({ onCreateGoal })

    await user.click(screen.getByRole('button', { name: 'Editar Dominar Spring Boot' }))

    const titleInput = screen.getByLabelText('Título')
    expect(titleInput).toHaveValue('Dominar Spring Boot')

    await user.clear(titleInput)
    await user.type(titleInput, 'Dominar Spring Boot 3')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onCreateGoal).toHaveBeenCalledWith({
      id: 10,
      title: 'Dominar Spring Boot 3',
      description: 'Concluir testes e deploy',
      targetDate: '2026-12-31',
      completed: false,
    })
  })

  it('alterna a conclusão do objetivo ao clicar no botão de check', async () => {
    const user = userEvent.setup()
    const onToggleGoal = vi.fn()
    renderGoalsPage({ onToggleGoal })

    await user.click(screen.getByRole('button', { name: 'Concluir Dominar Spring Boot' }))

    expect(onToggleGoal).toHaveBeenCalledTimes(1)
    expect(onToggleGoal).toHaveBeenCalledWith(sampleGoals[0])
  })

  it('abre diálogo de confirmação ao excluir objetivo, permite cancelar e confirma exclusão', async () => {
    const user = userEvent.setup()
    const onDeleteGoal = vi.fn()
    renderGoalsPage({ onDeleteGoal })

    await user.click(screen.getByRole('button', { name: 'Excluir Dominar Spring Boot' }))

    const confirmDialog = screen.getByRole('alertdialog')
    expect(within(confirmDialog).getByText('Excluir objetivo?')).toBeInTheDocument()

    await user.click(within(confirmDialog).getByRole('button', { name: 'Cancelar' }))
    expect(onDeleteGoal).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Excluir Dominar Spring Boot' }))
    const confirmDialogAgain = screen.getByRole('alertdialog')
    await user.click(within(confirmDialogAgain).getByRole('button', { name: 'Excluir' }))

    expect(onDeleteGoal).toHaveBeenCalledTimes(1)
    expect(onDeleteGoal).toHaveBeenCalledWith(10)
  })
})
