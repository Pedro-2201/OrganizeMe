import { useState } from 'react'
import FieldError from '../components/FieldError'
import Icon from '../components/Icon'
import InlineAlert from '../components/InlineAlert'
import ThemeToggle from '../components/ThemeToggle'
import { useFormErrors } from '../hooks/useFormErrors'

const KNOWN_FIELDS = ['email', 'password']

function LoginPage({ onLogin, onNavigate }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const { formRef, fieldErrors, clearFieldError, showFieldErrors, handleApiError } =
    useFormErrors(KNOWN_FIELDS)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    const cleanEmail = email.trim()
    const localErrors = {}
    if (!cleanEmail) localErrors.email = 'O e-mail é obrigatório.'
    if (!password) localErrors.password = 'A senha é obrigatória.'
    if (Object.keys(localErrors).length > 0) {
      showFieldErrors(localErrors)
      return
    }

    setIsLoading(true)

    try {
      if (onLogin) {
        await onLogin({ email: cleanEmail, password, rememberMe })
      }
    } catch (err) {
      handleApiError(err, setErrorMessage, 'Erro ao realizar login. Tente novamente.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="login-wrapper">
      <div className="login-theme-toggle">
        <ThemeToggle />
      </div>
      <div className="login-container">
        <header className="login-header">
          <div className="brand login-brand">
            <span className="brand-mark">
              <Icon name="layers" size={18} strokeWidth={2.5} />
            </span>
            <span>Organize<span className="brand-accent">Me</span></span>
          </div>
          <h1>Bem-vindo de volta</h1>
          <p className="subtitle">Entre para gerenciar suas tarefas e objetivos.</p>
        </header>

        <InlineAlert
          message={errorMessage}
          className="login-error"
          onDismiss={() => setErrorMessage('')}
        />

        <form ref={formRef} className="login-form" method="post" onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="email">Email</label>
            <span id="login-email-hint" className="field-hint">
              Formato: voce@exemplo.com
            </span>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck="false"
              required
              enterKeyHint="next"
              autoFocus
              aria-invalid={fieldErrors.email ? 'true' : 'false'}
              aria-describedby={
                fieldErrors.email ? 'login-email-hint login-email-error' : 'login-email-hint'
              }
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clearFieldError('email')
              }}
              placeholder="seu.email@exemplo.com"
            />
            <div
              id="login-email-error"
              className={fieldErrors.email ? 'field-error-msg is-visible' : 'field-error-msg'}
            >
              <Icon name="alert" size={13} />{' '}
              {fieldErrors.email || 'Informe um endereço de email válido.'}
            </div>
          </div>

          <div className="input-group">
            <div className="password-label-row">
              <label htmlFor="current-password">Senha</label>
            </div>
            <div className="password-input-wrapper">
              <input
                id="current-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                enterKeyHint="done"
                aria-invalid={fieldErrors.password ? 'true' : 'false'}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clearFieldError('password')
                }}
                placeholder="Digite sua senha"
              />
              <button
                type="button"
                className="password-toggle-btn"
                aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <Icon name="eye-off" /> : <Icon name="eye" />}
              </button>
            </div>
            <FieldError id="login-password-error" message={fieldErrors.password} />
          </div>

          <div className="remember-me-row">
            <label className="checkbox-label" htmlFor="remember-me">
              <input
                type="checkbox"
                id="remember-me"
                name="remember-me"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Manter conectado neste navegador</span>
            </label>
          </div>

          <button
            type="submit"
            className="primary-button login-submit-btn"
            disabled={isLoading}
          >
            {isLoading ? 'Entrando...' : 'Entrar no Workspace'}
          </button>
        </form>

        <footer className="login-footer">
          <p>
            Não tem uma conta?{' '}
            <a
              href="#cadastro"
              onClick={(e) => {
                e.preventDefault()
                if (onNavigate) onNavigate('register')
              }}
            >
              Cadastre-se gratuitamente
            </a>
          </p>
        </footer>
      </div>
    </div>
  )
}

export default LoginPage
