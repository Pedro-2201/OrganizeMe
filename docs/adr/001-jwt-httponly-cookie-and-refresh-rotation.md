# ADR-001: Autenticação com Access Token curto e Refresh Token rotacionado em cookies `HttpOnly`

- **Status:** Aceito
- **Data:** 2026-12-28

## Contexto

Armazenar JWTs no `localStorage` expõe o token a ataques XSS (qualquer script malicioso pode lê-lo). Além disso, utilizar um único Access Token de longa duração (24 horas) amplia a janela de risco caso o token seja comprometido e impede revogação efetiva antes da expiração.

## Decisão

Adotar dois cookies `HttpOnly; SameSite=Lax` (com flag `Secure` ativada automaticamente sob HTTPS ou `X-Forwarded-Proto: https`):

1. **Access Token (`organizeme_token`):** JWT de vida curta (**15 min** — `JWT_EXPIRATION=900000`), escopo `Path=/`, validado pelo `JwtAuthFilter` (que também aceita `Authorization: Bearer <token>` para clientes de API como o Swagger UI).
2. **Refresh Token (`organizeme_refresh_token`):** token opaco aleatório (32 bytes via `SecureRandom`), vida de **7 dias** (`JWT_REFRESH_EXPIRATION=604800000`), escopo restrito `Path=/api/auth`, persistido no PostgreSQL (`refresh_tokens`) **apenas como hash SHA-256**.
3. **Rotação e detecção de reuso:** cada `POST /api/auth/refresh` revoga o token utilizado e emite um novo na mesma `family_id`. Se um token já revogado for reutilizado, toda a família é revogada imediatamente (`@Transactional(noRollbackFor = InvalidRefreshTokenException.class)`).
4. **Revogação no logout:** `POST /api/auth/logout` revoga a família no banco e limpa ambos os cookies (`Max-Age=0`).
5. **Renovação `single-flight` no frontend:** `frontend/src/services/api.js` intercepta respostas `401` (exceto rotas de autenticação) e compartilha uma única Promise de refresh entre chamadas concorrentes antes de repetir a requisição original.

## Alternativas Consideradas

- **Token único de 24h em cookie `HttpOnly`:** mais simples, porém sem revogação no servidor e com janela extensa de comprometimento.
- **JWT no `localStorage`:** vulnerável a exfiltração via XSS.
- **Sessão tradicional server-side (`JSESSIONID`):** exigiria estado de sessão para cada requisição autenticada, dificultando clientes Bearer/API.

## Consequências

- **Positivas:** mitigação de XSS (cookies inacessíveis via JS), menor janela de exposição do Access Token, revogação real no logout e detecção automática de reuso de token.
- **Trade-offs:** exige a tabela `refresh_tokens` no banco e lógica de deduplicação `single-flight` no cliente HTTP para evitar corridas entre requisições paralelas.
