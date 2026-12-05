import { useMemo, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import FieldError from '../components/FieldError'
import Icon from '../components/Icon'
import InlineAlert from '../components/InlineAlert'
import Modal from '../components/Modal'
import { useFormErrors } from '../hooks/useFormErrors'

const KNOWN_FIELDS = [
  'title',
  'description',
  'priority',
  'goalId',
  'goal',
  'estimatedMinutes',
  'spentMinutes',
]

const filters = [
  { value: 'todas', label: 'Todas' },
  { value: 'pendentes', label: 'Pendentes' },
  { value: 'concluidas', label: 'Concluídas' },
]

const priorityLabels = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
}

const emptyFormState = {
  id: null,
  title: '',
  description: '',
  priority: 'MEDIUM',
  estimatedMinutes: '',
  spentMinutes: '',
  goalId: '',
  completed: false,
}

function TasksPage({
  tasks,
  goals = [],
  isLoading,
  error,
  onRetry,
  onToggleTask,
  onCreateTask,
  onDeleteTask,
  todayDate,
}) {
  const [activeFilter, setActiveFilter] = useState('todas')
  const [searchQuery, setSearchQuery] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [pendingDelete, setPendingDelete] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [taskForm, setTaskForm] = useState(emptyFormState)
  const {
    formRef,
    fieldErrors,
    clearFieldError,
    resetFieldErrors,
    showFieldErrors,
    handleApiError,
  } = useFormErrors(KNOWN_FIELDS)

  const visibleTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (activeFilter === 'pendentes' && task.completed) return false
      if (activeFilter === 'concluidas' && !task.completed) return false
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchTitle = (task.title || '').toLowerCase().includes(q)
        const matchDesc = (task.description || '').toLowerCase().includes(q)
        const matchGoal = (task.goal?.title || '').toLowerCase().includes(q)
        if (!matchTitle && !matchDesc && !matchGoal) return false
      }
      return true
    })
  }, [activeFilter, searchQuery, tasks])

  const completedTasks = tasks.filter((task) => task.completed).length
  const pendingTasks = tasks.length - completedTasks
  const progressPercent = tasks.length
    ? Math.round((completedTasks / tasks.length) * 100)
    : 0

  function openNewTaskModal() {
    setTaskForm(emptyFormState)
    setFormError('')
    resetFieldErrors()
    setIsFormOpen(true)
  }

  function openEditTaskModal(task) {
    setTaskForm({
      id: task.id,
      title: task.title || '',
      description: task.description || '',
      priority: task.priority || 'MEDIUM',
      estimatedMinutes: task.estimatedMinutes ? String(task.estimatedMinutes) : '',
      spentMinutes: task.spentMinutes ? String(task.spentMinutes) : '',
      goalId: task.goal?.id ? String(task.goal.id) : '',
      completed: Boolean(task.completed),
    })
    setFormError('')
    resetFieldErrors()
    setIsFormOpen(true)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const title = taskForm.title.trim()
    if (!title) {
      showFieldErrors({ title: 'O título da tarefa é obrigatório.' })
      return
    }

    setIsSaving(true)
    setFormError('')
    resetFieldErrors()
    try {
      const payload = {
        ...(taskForm.id ? { id: taskForm.id } : {}),
        title,
        description: taskForm.description.trim(),
        completed: taskForm.completed,
        priority: taskForm.priority || 'MEDIUM',
        estimatedMinutes: Number(taskForm.estimatedMinutes) || 0,
        spentMinutes: Number(taskForm.spentMinutes) || 0,
        goalId: taskForm.goalId ? Number(taskForm.goalId) : null,
      }
      await onCreateTask(payload)
      setTaskForm(emptyFormState)
      setIsFormOpen(false)
    } catch (submitError) {
      if (!submitError.isAuthError) {
        handleApiError(submitError, setFormError, 'Não foi possível salvar a task.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="content" id="tasks">
      <header className="topbar">
        <div className="breadcrumb">
          Workspace <span>/</span> <strong>Minhas tasks</strong>
        </div>
      </header>

      <section className="page-heading">
        <div>
          <p className="eyebrow">{todayDate}</p>
          <h1>Minhas tasks</h1>
          <p className="subtitle">
            Organize suas atividades diárias, vincule a objetivos e acompanhe seu tempo.
          </p>
        </div>
        <button
          className="primary-button"
          type="button"
          onClick={openNewTaskModal}
        >
          <Icon name="plus" size={16} /> Nova task
        </button>
      </section>

      <section className="summary-grid" aria-label="Resumo das tasks">
        <article className="summary-card">
          <span className="summary-icon teal"><Icon name="clock" size={20} /></span>
          <div>
            <span>Tasks pendentes</span>
            <strong>{pendingTasks}</strong>
          </div>
          <small>para concluir</small>
        </article>
        <article className="summary-card">
          <span className="summary-icon emerald"><Icon name="check" size={20} /></span>
          <div>
            <span>Concluídas</span>
            <strong>{completedTasks}</strong>
          </div>
          <small>finalizadas</small>
        </article>
        <article className="summary-card">
          <span className="summary-icon amber"><Icon name="trend-up" size={20} /></span>
          <div className="summary-progress-col">
            <span>Progresso geral</span>
            <strong>{progressPercent}%</strong>
            <div className="mini-progress-track" aria-hidden="true">
              <div
                className="mini-progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
          <small>concluído</small>
        </article>
      </section>

      <section className="tasks-section">
        <InlineAlert
          message={error}
          actionLabel="Tentar novamente"
          onAction={onRetry}
        />

        <div className="section-header">
          <div>
            <h2>
              Lista de tasks <span>{visibleTasks.length}</span>
            </h2>
            <p>Clique no check para concluir ou nos botões ao lado para editar/excluir.</p>
          </div>

          <div className="toolbar-controls">
            <div className="search-box">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar task ou objetivo..."
                aria-label="Buscar tasks"
              />
            </div>
            <div className="filters" role="group" aria-label="Filtrar tasks">
              {filters.map((filter) => (
                <button
                  className={
                    activeFilter === filter.value ? 'filter active' : 'filter'
                  }
                  key={filter.value}
                  type="button"
                  onClick={() => setActiveFilter(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="task-list">
          {isLoading ? (
            <div className="empty-state">
              <p>Carregando tasks...</p>
            </div>
          ) : visibleTasks.length ? (
            visibleTasks.map((task) => (
              <article
                className={task.completed ? 'task-card completed' : 'task-card'}
                key={task.id}
              >
                <button
                  className="check-button"
                  type="button"
                  aria-label={
                    task.completed
                      ? `Reabrir ${task.title}`
                      : `Concluir ${task.title}`
                  }
                  onClick={() => onToggleTask(task)}
                >
                  {task.completed ? <Icon name="check" size={13} strokeWidth={2.5} /> : null}
                </button>

                <div className="task-info">
                  <div className="task-title-row">
                    <h3>{task.title}</h3>
                    <span
                      className={`priority ${(task.priority || 'MEDIUM').toLowerCase()}`}
                    >
                      {priorityLabels[task.priority] || 'Média'}
                    </span>
                    {task.goal && (
                      <span className="goal-tag" title="Objetivo vinculado">
                        <Icon name="target" size={12} /> {task.goal.title}
                      </span>
                    )}
                  </div>
                  {task.description && <p>{task.description}</p>}
                  <div className="task-meta-row">
                    <span className="due-date">
                      <Icon name="clock" size={13} />
                      {task.estimatedMinutes > 0
                        ? `${task.estimatedMinutes} min estimados${
                            task.spentMinutes > 0
                              ? ` • ${task.spentMinutes} min gastos`
                              : ''
                          }`
                        : 'Sem estimativa'}
                    </span>
                  </div>
                </div>

                <div className="card-actions">
                  <button
                    className="icon-action-btn"
                    type="button"
                    title="Editar task"
                    aria-label={`Editar ${task.title}`}
                    onClick={() => openEditTaskModal(task)}
                  >
                    <Icon name="edit" />
                  </button>
                  {onDeleteTask && (
                    <button
                      className="icon-action-btn danger"
                      type="button"
                      title="Excluir task"
                      aria-label={`Excluir ${task.title}`}
                      onClick={() => setPendingDelete(task)}
                    >
                      <Icon name="trash" />
                    </button>
                  )}
                </div>
              </article>
            ))
          ) : (
            <div className="empty-state">
              <span className="empty-icon"><Icon name="check" size={22} /></span>
              <h3>Nenhuma task encontrada</h3>
              <p>
                Adicione uma nova task no botão acima ou ajuste sua busca/filtro.
              </p>
            </div>
          )}
        </div>
      </section>

      {isFormOpen && (
        <Modal onClose={() => setIsFormOpen(false)} labelledBy="task-form-title">
          <form ref={formRef} className="task-form" onSubmit={handleSubmit}>
            <div className="form-heading">
              <div>
                <p className="eyebrow">
                  {taskForm.id ? 'EDITAR TASK' : 'NOVA TASK'}
                </p>
                <h2 id="task-form-title">
                  {taskForm.id
                    ? 'Atualizar detalhes da task'
                    : 'O que precisa ser feito?'}
                </h2>
              </div>
              <button
                type="button"
                className="close-button"
                onClick={() => setIsFormOpen(false)}
                aria-label="Fechar"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <InlineAlert
              message={formError}
              onDismiss={() => setFormError('')}
            />

            <label htmlFor="title">Título</label>
            <input
              id="title"
              data-autofocus
              required
              aria-invalid={fieldErrors.title ? 'true' : 'false'}
              aria-describedby={fieldErrors.title ? 'task-title-error' : undefined}
              value={taskForm.title}
              onChange={(event) => {
                setTaskForm({ ...taskForm, title: event.target.value })
                clearFieldError('title')
              }}
              placeholder="Ex.: Preparar apresentação do projeto"
            />
            <FieldError id="task-title-error" message={fieldErrors.title} />

            <label htmlFor="description">
              Descrição <span>(opcional)</span>
            </label>
            <textarea
              id="description"
              rows="3"
              aria-invalid={fieldErrors.description ? 'true' : 'false'}
              aria-describedby={fieldErrors.description ? 'task-description-error' : undefined}
              value={taskForm.description}
              onChange={(event) => {
                setTaskForm({ ...taskForm, description: event.target.value })
                clearFieldError('description')
              }}
              placeholder="Adicione notas, links ou passos importantes..."
            />
            <FieldError id="task-description-error" message={fieldErrors.description} />

            <div className="form-row">
              <div>
                <label htmlFor="priority">Prioridade</label>
                <select
                  id="priority"
                  aria-invalid={fieldErrors.priority ? 'true' : 'false'}
                  aria-describedby={fieldErrors.priority ? 'task-priority-error' : undefined}
                  value={taskForm.priority}
                  onChange={(event) => {
                    setTaskForm({ ...taskForm, priority: event.target.value })
                    clearFieldError('priority')
                  }}
                >
                  <option value="LOW">Baixa</option>
                  <option value="MEDIUM">Média</option>
                  <option value="HIGH">Alta</option>
                </select>
                <FieldError id="task-priority-error" message={fieldErrors.priority} />
              </div>

              <div>
                <label htmlFor="goalId">
                  Objetivo vinculado <span>(opcional)</span>
                </label>
                <select
                  id="goalId"
                  aria-invalid={fieldErrors.goalId || fieldErrors.goal ? 'true' : 'false'}
                  aria-describedby={
                    fieldErrors.goalId || fieldErrors.goal ? 'task-goal-error' : undefined
                  }
                  value={taskForm.goalId}
                  onChange={(event) => {
                    setTaskForm({ ...taskForm, goalId: event.target.value })
                    clearFieldError('goalId')
                    clearFieldError('goal')
                  }}
                >
                  <option value="">Sem vínculo</option>
                  {goals.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.title}
                    </option>
                  ))}
                </select>
                <FieldError
                  id="task-goal-error"
                  message={fieldErrors.goalId || fieldErrors.goal}
                />
              </div>
            </div>

            <div className="form-row">
              <div>
                <label htmlFor="estimatedMinutes">
                  Estimativa <span>(min)</span>
                </label>
                <input
                  id="estimatedMinutes"
                  type="number"
                  min="0"
                  aria-invalid={fieldErrors.estimatedMinutes ? 'true' : 'false'}
                  aria-describedby={
                    fieldErrors.estimatedMinutes ? 'task-estimated-error' : undefined
                  }
                  value={taskForm.estimatedMinutes}
                  onChange={(event) => {
                    setTaskForm({
                      ...taskForm,
                      estimatedMinutes: event.target.value,
                    })
                    clearFieldError('estimatedMinutes')
                  }}
                  placeholder="Ex.: 45"
                />
                <FieldError
                  id="task-estimated-error"
                  message={fieldErrors.estimatedMinutes}
                />
              </div>

              <div>
                <label htmlFor="spentMinutes">
                  Tempo dedicado <span>(min)</span>
                </label>
                <input
                  id="spentMinutes"
                  type="number"
                  min="0"
                  aria-invalid={fieldErrors.spentMinutes ? 'true' : 'false'}
                  aria-describedby={fieldErrors.spentMinutes ? 'task-spent-error' : undefined}
                  value={taskForm.spentMinutes}
                  onChange={(event) => {
                    setTaskForm({
                      ...taskForm,
                      spentMinutes: event.target.value,
                    })
                    clearFieldError('spentMinutes')
                  }}
                  placeholder="Ex.: 20"
                />
                <FieldError id="task-spent-error" message={fieldErrors.spentMinutes} />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setIsFormOpen(false)}
              >
                Cancelar
              </button>
              <button
                className="primary-button"
                type="submit"
                disabled={isSaving}
              >
                {isSaving
                  ? 'Salvando...'
                  : taskForm.id
                    ? 'Salvar alterações'
                    : 'Adicionar task'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Excluir task?"
          message={`"${pendingDelete.title}" será excluída permanentemente.`}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => {
            onDeleteTask(pendingDelete.id)
            setPendingDelete(null)
          }}
        />
      )}
    </main>
  )
}

export default TasksPage
