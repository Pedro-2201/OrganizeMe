# ADR-004: Contrato unificado de erros (`ErrorResponseDTO`) entre backend, Spring Security e frontend

- **Status:** Aceito
- **Data:** 2026-12-28

## Contexto

Respostas de erro heterogêneas (strings puras, `Map` ad-hoc, HTML padrão do Spring Security ou apenas o primeiro erro de validação) obrigam o frontend a tratar múltiplos formatos, degradam a experiência de formulários e correm o risco de expor detalhes internos ou stack traces ao cliente.

## Decisão

1. **Formato único (`ErrorResponseDTO`):** todas as respostas de erro da API seguem o record `ErrorResponseDTO` com `timestamp`, `status`, `error`, `message`, `path` e `fieldErrors` (omitido quando nulo via `@JsonInclude(NON_NULL)`).
2. **Handler global (`common/exception/GlobalExceptionHandler`):** centraliza o mapeamento de exceções de domínio (`404`, `409`, `401`), erros HTTP/Spring Web (`NoResourceFoundException` `404`, `HttpRequestMethodNotSupportedException` `405`, `MissingServletRequestParameterException` `400`, `MethodArgumentTypeMismatchException` `400`, `HttpMessageNotReadableException` `400`), validações (`MethodArgumentNotValidException` `400` retornando todos os erros em `fieldErrors`), integridade (`DataIntegrityViolationException` `409`) e fallback genérico `Exception` (`500` com mensagem neutra e log completo no servidor).
3. **Alinhamento do Spring Security:** `RestAuthenticationEntryPoint` (`401`) e `RestAccessDeniedHandler` (`403`) respondem com o mesmo JSON `ErrorResponseDTO` antes da camada MVC.
4. **Consumo padronizado no frontend:** `apiFetch` encapsula `data.message` e `data.fieldErrors` em `ApiError`; `useFormErrors` + `FieldError` exibem cada mensagem abaixo do respectivo campo (com `aria-invalid`, `aria-describedby` e foco automático), enquanto erros gerais usam `InlineAlert` e falhas rápidas usam `Toast`.

## Alternativas Consideradas

- **`try/catch` em cada controller:** gera duplicação e inconsistência entre endpoints.
- **Retornar apenas o primeiro erro de validação:** exige múltiplas submissões do usuário para descobrir todos os campos inválidos.
- **Deixar o Spring Security retornar resposta padrão:** em `401`/`403` o corpo poderia não conter `message` em JSON.

## Consequências

- **Positivas:** previsibilidade para o frontend e clientes da API, nenhuma exposição de stack trace em produção, acessibilidade superior em formulários e cobertura direta em `GlobalExceptionHandlerTest` (17 testes).
- **Trade-offs:** exige manter novos handlers explícitos quando surgirem novas exceções de domínio específicas.
