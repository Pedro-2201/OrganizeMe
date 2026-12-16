import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/api'
import TasksPage from './TasksPage'

const sampleGoals = [
  { id: 10, title: 'Dominar Spring Boot', completed: false },
  { id: 11, title: 'Subir em Docker', completed: false },
]

const sampleTasks = [
  {
    id: 1,
    title: 'Estudar Vitest',
    description: 'Configurar testes no frontend',
    completed: false,
    priority: 'HIGH',
    estimatedMinutes: 60,
    spentMinutes: 20,
    goal: { id: 10, title: 'Dominar Spring Boot' },
  },
  {
    id: 2,
    title: 'Revisar documentação',
    description: 'Atualizar README',
    completed: true,
    priority: 'LOW',
    estimatedMinutes: 30,
    spentMinutes: 30,
    goal: null,
  },
]

function renderTasksPage(overrides = {}) {
  const props = {
    tasks: sampleTasks,
    goals: sampleGoals,
    isLoading: false,
    error: '',
    onRetry: vi.fn(),
    onToggleTask: vi.fn(),
    onCreateTask: vi.fn().mockResolvedValue(undefined),
    onDeleteTask: vi.fn(),
    todayDate: 'QUARTA-FEIRA, 16 DE DEZEMBRO',
    ...overrides,
  }
  return { ...render(<TasksPage {...props} />), props }
}

describe('TasksPage', () => {
  it('renderiza as tarefas, o resumo numérico e a tag de objetivo vinculado', () => {
    renderTasksPage()

    expect(screen.getByText('Estudar Vitest')).toBeInTheDocument()
    expect(screen.getByText('Revisar documentação')).toBeInTheDocument()
    expect(screen.getByText('Dominar Spring Boot')).toBeInTheDocument()

    const summary = screen.getByLabelText('Resumo das tasks')
    expect(within(summary).getByText('50%')).toBeInTheDocument()
    expect(within(summary).getAllByText('1')).toHaveLength(2)
  })

  it('filtra tasks por status (Pendentes / Concluídas) e busca textual', async () => {
    const user = userEvent.setup()
    renderTasksPage()

    await user.click(screen.getByRole('button', { name: 'Pendentes' }))
    expect(screen.getByText('Estudar Vitest')).toBeInTheDocument()
    expect(screen.queryByText('Revisar documentação')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Concluídas' }))
    expect(screen.queryByText('Estudar Vitest')).not.toBeInTheDocument()
    expect(screen.getByText('Revisar documentação')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Todas' }))
    await user.type(screen.getByLabelText('Buscar tasks'), 'Spring')
    expect(screen.getByText('Estudar Vitest')).toBeInTheDocument()
    expect(screen.queryByText('Revisar documentação')).not.toBeInTheDocument()
  })

  it('cria uma nova task pelo modal enviando o payload esperado e fecha o modal', async () => {
    const user = userEvent.setup()
    const onCreateTask = vi.fn().mockResolvedValue(undefined)
    renderTasksPage({ onCreateTask })

    await user.click(screen.getByRole('button', { name: /Nova task/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Título'), 'Implementar testes RTL')
    await user.type(screen.getByLabelText(/Descrição/), 'Cobrir TasksPage')
    await user.selectOptions(screen.getByLabelText('Prioridade'), 'HIGH')
    await user.selectOptions(screen.getByLabelText(/Objetivo vinculado/), '10')
    await user.type(screen.getByLabelText(/Estimativa/), '45')
    await user.type(screen.getByLabelText(/Tempo dedicado/), '15')

    await user.click(screen.getByRole('button', { name: 'Adicionar task' }))

    expect(onCreateTask).toHaveBeenCalledTimes(1)
    expect(onCreateTask).toHaveBeenCalledWith({
      title: 'Implementar testes RTL',
      description: 'Cobrir TasksPage',
      completed: false,
      priority: 'HIGH',
      estimatedMinutes: 45,
      spentMinutes: 15,
      goalId: 10,
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('valida título obrigatório localmente e exibe fieldErrors da API mantendo o modal aberto', async () => {
    const user = userEvent.setup()
    const onCreateTask = vi.fn().mockRejectedValue(
      new ApiError('Dados inválidos', 400, {
        fieldErrors: { title: 'O título já está em uso ou inválido' },
      })
    )
    renderTasksPage({ onCreateTask })

    await user.click(screen.getByRole('button', { name: /Nova task/i }))
    const dialog = screen.getByRole('dialog')
    const form = dialog.querySelector('form')

    fireEvent.submit(form)
    expect(screen.getByText('O título da tarefa é obrigatório.')).toBeInTheDocument()
    expect(onCreateTask).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Título'), 'Task com erro de API')
    await user.click(screen.getByRole('button', { name: 'Adicionar task' }))

    expect(await screen.findByText('O título já está em uso ou inválido')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('edita uma task existente enviando o id no payload para onCreateTask', async () => {
    const user = userEvent.setup()
    const onCreateTask = vi.fn().mockResolvedValue(undefined)
    renderTasksPage({ onCreateTask })

    await user.click(screen.getByRole('button', { name: 'Editar Estudar Vitest' }))

    const titleInput = screen.getByLabelText('Título')
    expect(titleInput).toHaveValue('Estudar Vitest')

    await user.clear(titleInput)
    await user.type(titleInput, 'Estudar Vitest e RTL')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onCreateTask).toHaveBeenCalledWith({
      id: 1,
      title: 'Estudar Vitest e RTL',
      description: 'Configurar testes no frontend',
      completed: false,
      priority: 'HIGH',
      estimatedMinutes: 60,
      spentMinutes: 20,
      goalId: 10,
    })
  })

  it('alterna a conclusão da task ao clicar no botão de check', async () => {
    const user = userEvent.setup()
    const onToggleTask = vi.fn()
    renderTasksPage({ onToggleTask })

    await user.click(screen.getByRole('button', { name: 'Concluir Estudar Vitest' }))

    expect(onToggleTask).toHaveBeenCalledTimes(1)
    expect(onToggleTask).toHaveBeenCalledWith(sampleTasks[0])
  })

  it('abre diálogo de confirmação ao excluir task, permite cancelar e confirma exclusão', async () => {
    const user = userEvent.setup()
    const onDeleteTask = vi.fn()
    renderTasksPage({ onDeleteTask })

    await user.click(screen.getByRole('button', { name: 'Excluir Estudar Vitest' }))

    const confirmDialog = screen.getByRole('alertdialog')
    expect(within(confirmDialog).getByText('Excluir task?')).toBeInTheDocument()

    await user.click(within(confirmDialog).getByRole('button', { name: 'Cancelar' }))
    expect(onDeleteTask).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Excluir Estudar Vitest' }))
    const confirmDialogAgain = screen.getByRole('alertdialog')
    await user.click(within(confirmDialogAgain).getByRole('button', { name: 'Excluir' }))

    expect(onDeleteTask).toHaveBeenCalledTimes(1)
    expect(onDeleteTask).toHaveBeenCalledWith(1)
  })
})
