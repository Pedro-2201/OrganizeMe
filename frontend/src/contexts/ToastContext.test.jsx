import { render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { useToast } from '../hooks/useToast'
import { ToastProvider } from './ToastContext'

function ToastTrigger() {
  const { notify } = useToast()

  return (
    <div>
      <button type="button" onClick={() => notify('Salvo com sucesso!', 'success')}>
        Notificar sucesso
      </button>
      <button type="button" onClick={() => notify('Erro ao salvar.', 'error')}>
        Notificar erro
      </button>
      <button
        type="button"
        onClick={() => {
          for (let i = 1; i <= 6; i += 1) {
            notify(`Toast ${i}`, 'info')
          }
        }}
      >
        Disparar seis
      </button>
    </div>
  )
}

describe('ToastContext / useToast', () => {
  it('lança erro quando useToast é utilizado fora de um ToastProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => renderHook(() => useToast())).toThrow(
      'useToast deve ser utilizado dentro de um ToastProvider.'
    )
  })

  it('exibe toasts de sucesso e erro com roles adequados e remove ao fechar', async () => {
    const user = userEvent.setup()
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>
    )

    await user.click(screen.getByRole('button', { name: 'Notificar sucesso' }))
    await user.click(screen.getByRole('button', { name: 'Notificar erro' }))

    expect(screen.getByRole('status')).toHaveTextContent('Salvo com sucesso!')
    expect(screen.getByRole('alert')).toHaveTextContent('Erro ao salvar.')

    const alertToast = screen.getByRole('alert')
    await user.click(within(alertToast).getByRole('button', { name: 'Fechar notificação' }))
    expect(screen.queryByText('Erro ao salvar.')).not.toBeInTheDocument()
    expect(screen.getByText('Salvo com sucesso!')).toBeInTheDocument()
  })

  it('mantém no máximo 5 toasts simultâneos descartando o mais antigo', async () => {
    const user = userEvent.setup()
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>
    )

    await user.click(screen.getByRole('button', { name: 'Disparar seis' }))

    expect(screen.queryByText('Toast 1')).not.toBeInTheDocument()
    expect(screen.getByText('Toast 2')).toBeInTheDocument()
    expect(screen.getByText('Toast 3')).toBeInTheDocument()
    expect(screen.getByText('Toast 4')).toBeInTheDocument()
    expect(screen.getByText('Toast 5')).toBeInTheDocument()
    expect(screen.getByText('Toast 6')).toBeInTheDocument()
  })
})
