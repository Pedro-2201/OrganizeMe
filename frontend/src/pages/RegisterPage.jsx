import { useState } from 'react'
import FieldError from '../components/FieldError'
import Icon from '../components/Icon'
import InlineAlert from '../components/InlineAlert'
import ThemeToggle from '../components/ThemeToggle'
import { useFormErrors } from '../hooks/useFormErrors'

const KNOWN_FIELDS = ['name', 'email', 'password']

const strengthLevels = [
  { label: 'Muito fraca', color: '#e11d48' },
  { label: 'Fraca', color: '#f59e0b' },
  { label: 'Razoável', color: '#eab308' },
  { label: 'Boa', color: '#10b981' },
  { label: 'Forte', color: '#0d9488' },
]

// Pontua a senha de 0 a 4: tamanho, caixa mista, números e símbolos.
function getPasswordStrength(password) {
  if (!password) return null
  let score = 0
  if (password.length >= 6) score += 1
  if (password.length >= 10) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1
  return { score, ...strengthLevels[score] }
}

function RegisterPage({ onRegister, onNavigate }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const strength = getPasswordStrength(password)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const { formRef, fieldErrors, clearFieldError, showFieldErrors, handleApiError } =
    useFormErrors(KNOWN_FIELDS)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    const cleanName = name.trim()
    const cleanEmail = email.trim()

    const localErrors = {}
    if (!cleanName) localErrors.name = 'O nome é obrigatório.'
    if (!cleanEmail) localErrors.email = 'O e-mail é obrigatório.'
    if (!password) {
      localErrors.password = 'A senha é obrigatória.'
    } else if (password.length < 6) {
      localErrors.password = 'A senha deve conter no mínimo 6 caracteres.'
    }
    if (Object.keys(localErrors).length > 0) {
      showFieldErrors(localErrors)
      return
    }

    setIsLoading(true)

    try {
      if (onRegister) {
        await onRegister({ name: cleanName, email: cleanEmail, password })
      }
    } catch (err) {
      handleApiError(err, setErrorMessage, 'Erro ao criar conta. Tente novamente.')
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
          <h1>Crie sua conta</h1>
          <p className="subtitle">
            Comece em segundos. Tudo o que você precisa para organizar sua rotina.
          </p>
        </header>

        <InlineAlert
          message={errorMessage}
          className="login-error"
          onDismiss={() => setErrorMessage('')}
        />

        <form ref={formRef} className="login-form" method="post" onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="name">Nome completo</label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              required
              enterKeyHint="next"
              autoFocus
              aria-invalid={fieldErrors.name ? 'true' : 'false'}
              aria-describedby={fieldErrors.name ? 'reg-name-error' : undefined}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clearFieldError('name')
              }}
              placeholder="Ex.: Pedro Xavier"
            />
            <FieldError id="reg-name-error" message={fieldErrors.name} />
          </div>

          <div className="input-group">
            <label htmlFor="email">Email</label>
            <span id="reg-email-hint" className="field-hint">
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
              aria-invalid={fieldErrors.email ? 'true' : 'false'}
              aria-describedby={
                fieldErrors.email ? 'reg-email-hint reg-email-error' : 'reg-email-hint'
              }
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clearFieldError('email')
              }}
              placeholder="seu.email@exemplo.com"
            />
            <div
              id="reg-email-error"
              className={fieldErrors.email ? 'field-error-msg is-visible' : 'field-error-msg'}
            >
              <Icon name="alert" size={13} />{' '}
              {fieldErrors.email || 'Informe um endereço de email válido.'}
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="new-password">Senha</label>
            <span id="reg-password-hint" className="field-hint">
              Mínimo de 6 caracteres
            </span>
            <div className="password-input-wrapper">
              <input
                id="new-password"
                name="new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={6}
                enterKeyHint="done"
                aria-invalid={fieldErrors.password ? 'true' : 'false'}
                aria-describedby={
                  fieldErrors.password
                    ? 'reg-password-hint reg-password-strength reg-password-error'
                    : 'reg-password-hint reg-password-strength'
                }
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clearFieldError('password')
                }}
                placeholder="Crie uma senha segura"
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
            <FieldError id="reg-password-error" message={fieldErrors.password} />
            {strength && (
              <div className="password-strength" id="reg-password-strength">
                <div className="password-strength-bar" aria-hidden="true">
                  <span style={{ width: `${(strength.score + 1) * 20}%`, background: strength.color }} />
                </div>
                <small aria-live="polite">Força da senha: {strength.label}</small>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="primary-button login-submit-btn"
            disabled={isLoading}
          >
            {isLoading ? 'Criando conta...' : 'Criar conta gratuita'}
          </button>
        </form>

        <footer className="login-footer">
          <p>
            Já tem uma conta?{' '}
            <a
              href="#login"
              onClick={(e) => {
                e.preventDefault()
                if (onNavigate) onNavigate('login')
              }}
            >
              Fazer login
            </a>
          </p>
        </footer>
      </div>
    </div>
  )
}

export default RegisterPage
