import { useCallback, useRef, useState } from 'react'

/**
 * Gerencia erros de validação por campo (fieldErrors), foco acessível no
 * primeiro campo inválido e separação entre erros de campo e alerta geral.
 */
export function useFormErrors(knownFields) {
  const formRef = useRef(null)
  const [fieldErrors, setFieldErrors] = useState({})

  const focusFirstInvalid = useCallback(() => {
    requestAnimationFrame(() => {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus()
    })
  }, [])

  const clearFieldError = useCallback((field) => {
    setFieldErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }, [])

  const resetFieldErrors = useCallback(() => {
    setFieldErrors({})
  }, [])

  const showFieldErrors = useCallback(
    (nextErrors) => {
      setFieldErrors(nextErrors)
      focusFirstInvalid()
    },
    [focusFirstInvalid]
  )

  const handleApiError = useCallback(
    (err, setBannerError, fallbackMessage) => {
      const serverErrors = err?.fieldErrors
      if (serverErrors && typeof serverErrors === 'object') {
        const mapped = {}
        const unmappedMessages = []

        for (const [key, msg] of Object.entries(serverErrors)) {
          if (knownFields.includes(key)) {
            mapped[key] = msg
          } else if (msg) {
            unmappedMessages.push(msg)
          }
        }

        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped)
          setBannerError(unmappedMessages.join(' '))
          focusFirstInvalid()
          return
        }
      }

      setFieldErrors({})
      setBannerError(err?.message || fallbackMessage)
    },
    [focusFirstInvalid, knownFields]
  )

  return {
    formRef,
    fieldErrors,
    clearFieldError,
    resetFieldErrors,
    showFieldErrors,
    handleApiError,
  }
}

