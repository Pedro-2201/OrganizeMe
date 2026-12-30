# Arquitetura do OrganizeMe

> Documento técnico de referência da arquitetura full-stack do **OrganizeMe**, cobrindo camadas do backend, estrutura do frontend, fluxo de autenticação com Refresh Token, proxy reverso, tratamento de erros e estratégia de testes.

> **Documentos relacionados:**
> - [Decisões Arquiteturais (ADRs)](adr/README.md)
> - [Manual do Backend](../backend/README.md)
> - [Manual do Frontend](../frontend/README.md)

---

## 1. Visão Geral e Fluxo de Requisições

O **OrganizeMe** segue uma arquitetura cliente-servidor desacoplada: uma SPA **React 19 + Vite 8** comunica-se com uma API RESTful **Spring Boot 3.4.3 (Java 21)** persistida em **PostgreSQL 16**, com **Nginx** atuando como servidor de estáticos e proxy reverso.

```text
  [Navegador — React 19 + react-router-dom]
       │  • Rotas SPA: /, /tasks, /goals, /login, /register
       │  • Chamadas HTTP: /api/* (cookies HttpOnly + credentials: 'include')
       ▼
  ┌──────────────────────────────────────────────┐
  │       Nginx (prod) / Vite Proxy (dev)        │
  │  • /api, /swagger-ui, /v3/api-docs → backend │
  │  • /* (SPA fallback) → index.html            │
  └──────────────────────┬───────────────────────┘
                         ▼
  ┌──────────────────────────────────────────────┐
  │      Spring Security + JwtAuthFilter         │
  │  • Extrai Access Token (cookie ou Bearer)    │
  │  • 401/403 padronizados em ErrorResponseDTO  │
  └──────────────────────┬───────────────────────┘
                         ▼
  ┌──────────────────────────────────────────────┐
  │          Controllers (/api/*)                │
  │  • Validação @Valid em Java Records (DTOs)   │
  │  • Injeção de @AuthenticationPrincipal User  │
  └──────────────────────┬───────────────────────┘
                         ▼
  ┌──────────────────────────────────────────────┐
  │          Services (@Transactional)           │
  │  • Regras de negócio e isolamento por User   │
  │  • Exceções semânticas de domínio            │
  └──────────────────────┬───────────────────────┘
                         ▼
  ┌──────────────────────────────────────────────┐
  │     Repositories (Spring Data JPA)           │
  │  • findByUser / findByIdAndUser              │
  └──────────────────────┬───────────────────────┘
                         ▼
  ┌──────────────────────────────────────────────┐
  │                PostgreSQL 16                 │
  │  • users, refresh_tokens, goals, tasks       │
  └──────────────────────────────────────────────┘
```

---

## 2. Arquitetura do Backend (`Java 21 + Spring Boot 3.4.3`)

### 2.1. Organização `Package-by-Feature`

O código em `backend/src/main/java/com/pedro_2201/organizeme_api/` é organizado por **domínio de negócio**, mantendo alta coesão e baixo acoplamento:

```text
organizeme_api/
├── auth/        # Autenticação, sessão JWT, Refresh Token e Spring Security
│   ├── config/      # ApplicationConfig, SecurityConfig, RestAuthenticationEntryPoint, RestAccessDeniedHandler
│   ├── controller/  # AuthController (/api/auth/*)
│   ├── dto/         # AuthResponseDTO, LoginRequestDTO, RegisterRequestDTO
│   ├── filter/      # JwtAuthFilter
│   ├── model/       # User (UserDetails), RefreshToken
│   ├── repository/  # UserRepository, RefreshTokenRepository
│   └── service/     # AuthService, JwtService, RefreshTokenService
├── goal/        # Metas pessoais (/api/goals/*)
│   ├── controller/, dto/, model/, repository/, service/
├── task/        # Tarefas diárias (/api/tasks/*)
│   ├── controller/, dto/, model/ (Task, Priority), repository/, service/
└── common/      # Recursos transversais
    ├── config/      # OpenApiConfig (Swagger / OpenAPI 3)
    └── exception/   # GlobalExceptionHandler, ErrorResponseDTO e exceções de domínio
```

### 2.2. Responsabilidades por Camada

| Camada | Responsabilidade | Convenções adotadas |
| :--- | :--- | :--- |
| **Controller** | Porta de entrada HTTP (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`). | Prefixo `/api/*`, `@Valid`, `@AuthenticationPrincipal User`, `201 Created` + header `Location` nos `POST`, anotações OpenAPI (`@Tag`, `@Operation`, `@ApiResponses`). |
| **Service** | Regras de negócio, titularidade e fronteira transacional. | Injeção por construtor (`private final` / `@RequiredArgsConstructor`), `@Transactional(readOnly = true)` em leituras e `@Transactional` em escritas; desacoplado de anotações web. |
| **Repository** | Persistência e consultas isoladas por usuário. | Spring Data JPA com `findByUser(user)` e `findByIdAndUser(id, user)`. |
| **Entity (`model/`)** | Mapeamento ORM das tabelas PostgreSQL. | `@Getter`/`@Setter` (evitando `@Data` em entidades JPA), `@ManyToOne(fetch = FetchType.LAZY)`, `@Enumerated(EnumType.STRING)`, timestamps automáticos. |
| **DTO (`dto/`)** | Contratos imutáveis de entrada e saída. | Java Records com Jakarta Bean Validation (`@NotBlank`, `@Size`, `@Email`, `@PositiveOrZero`) e mapeadores estáticos `fromEntity(...)`. |

### 2.3. Modelo de Domínio e Isolamento Multi-Tenant

* **`User` (`users`):** implementa `UserDetails` usando `email` como identificador principal e senha criptografada com BCrypt.
* **`RefreshToken` (`refresh_tokens`):** armazena apenas `token_hash` (SHA-256 em hexadecimal, 64 chars, único), `family_id` (UUID da cadeia de rotação), `user_id` (FK obrigatória), `expires_at`, `revoked` e `created_at`.
* **`Goal` (`goals`):** `title`, `description`, `targetDate` (`LocalDate`), `completed`, `user_id` (FK obrigatória), timestamps. Ao excluir uma meta em `GoalService.deleteGoal`, todas as tarefas vinculadas são desvinculadas (`goal = null`) **antes** da exclusão.
* **`Task` (`tasks`):** `title`, `description`, `completed`, `priority` (`LOW`/`MEDIUM`/`HIGH`), `estimatedMinutes`, `spentMinutes`, `goal_id` (FK opcional), `user_id` (FK obrigatória), timestamps. Ao vincular uma tarefa a uma meta (`goalId` ou `goal.id`), `TaskService` valida a titularidade via `GoalService.getGoalEntityById(goalId, user)`.

### 2.4. Autenticação e Segurança de Sessão

A sessão combina **Access Token curto** e **Refresh Token rotacionado** (detalhes em [ADR-001](adr/001-jwt-httponly-cookie-and-refresh-rotation.md)):

| Cookie | Duração padrão | `Path` | Flags | Papel |
| :--- | :---: | :---: | :--- | :--- |
| `organizeme_token` | **15 min** (`JWT_EXPIRATION=900000`) | `/` | `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS) | Access Token JWT validado pelo `JwtAuthFilter` (também aceito via `Authorization: Bearer`). |
| `organizeme_refresh_token` | **7 dias** (`JWT_REFRESH_EXPIRATION=604800000`) | `/api/auth` | `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS) | Token opaco (32 bytes via `SecureRandom`), enviado apenas em `/api/auth/*` e persistido como hash SHA-256. |

* **Rotação:** cada `POST /api/auth/refresh` revoga o token usado e emite um novo na mesma `family_id`.
* **Detecção de reuso:** se um token já revogado for apresentado novamente, toda a família (`revokeAllByFamilyId`) é revogada e a API responde `401` (`@Transactional(noRollbackFor = InvalidRefreshTokenException.class)` garante que a revogação seja confirmada no banco).
* **Logout:** `POST /api/auth/logout` revoga a família no banco e limpa ambos os cookies (`Max-Age=0`).

### 2.5. Tratamento Centralizado de Erros

Todos os erros retornam o record `ErrorResponseDTO` (`timestamp`, `status`, `error`, `message`, `path` e `fieldErrors` omitido quando nulo via `@JsonInclude(NON_NULL)`), detalhado em [ADR-004](adr/004-global-exception-handling-contract.md):

* **`GlobalExceptionHandler` (`@RestControllerAdvice`):** trata exceções de domínio (`404` para `TaskNotFoundException`/`GoalNotFoundException`/`UserNotFoundException`, `409` para `EmailAlreadyExistsException`, `401` para `InvalidRefreshTokenException`), erros HTTP/Spring Web (`NoResourceFoundException` `404`, `HttpRequestMethodNotSupportedException` `405`, `MissingServletRequestParameterException` `400`, `MethodArgumentTypeMismatchException` `400`, `HttpMessageNotReadableException` `400`, `MethodArgumentNotValidException` `400` com `fieldErrors`), integridade (`DataIntegrityViolationException` `409`), credenciais (`BadCredentialsException` `401`), `ResponseStatusException` e fallback genérico `Exception` (`500` sem vazar stack trace).
* **Segurança fora do MVC:** `RestAuthenticationEntryPoint` (`401`) e `RestAccessDeniedHandler` (`403`) escrevem o mesmo formato `ErrorResponseDTO` diretamente no `HttpServletResponse`.

---

## 3. Arquitetura do Frontend (`React 19 + Vite 8 + React Router`)

### 3.1. Fluxo de Camadas e Responsabilidades

```text
  Pages / Components  ──►  Hooks (estado de domínio)  ──►  Services (contratos HTTP)  ──►  apiFetch (cliente base)
```

| Diretório | Responsabilidade | Principais arquivos |
| :--- | :--- | :--- |
| **`src/services/`** | Único ponto que conhece `fetch` e URLs `/api/*`. | `api.js` (cliente base `apiFetch`, `ApiError`, refresh `single-flight`, handler `401`/`403`), `auth.js`, `tasks.js`, `goals.js`. |
| **`src/hooks/`** | Estado, carregamento, efeitos e ações CRUD por domínio. | `useTasks.js`, `useGoals.js`, `useAuth.js`, `useToast.js`, `useFormErrors.js`, `useTheme.js`. |
| **`src/contexts/`** | Estado global de sessão e notificações (toasts). | `AuthContext.jsx` (`verifySession`, `login`, `register`, `logout`), `ToastContext.jsx` (`ToastProvider` + `<Toast />` único). |
| **`src/routes/`** | Proteção declarativa de rotas privadas. | `ProtectedRoute.jsx` (loading, redirect para `/login` preservando `state.from`, `<Outlet />`). |
| **`src/pages/`** | Composição de telas. | `HomePage.jsx`, `TasksPage.jsx`, `GoalsPage.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`. |
| **`src/components/`** | Componentes reutilizáveis e acessíveis de UI. | `Sidebar.jsx`, `Modal.jsx`, `ConfirmDialog.jsx`, `InlineAlert.jsx`, `FieldError.jsx`, `Toast.jsx`, `Icon.jsx`, `ThemeToggle.jsx`. |

* **Desacoplamento entre hooks:** `useGoals` não importa `useTasks`. Ao excluir uma meta, `useGoals` dispara o callback opcional `onGoalDeleted(goalId)`, conectado pelo `App.jsx` ao `unlinkGoal` de `useTasks`.
* **Renovação `single-flight` em `api.js`:** se múltiplas requisições concorrentes (ex.: `GET /api/tasks` e `GET /api/goals`) receberem `401` simultaneamente, compartilham a mesma `refreshPromise`, disparando apenas **1** `POST /api/auth/refresh` e evitando falsos positivos de detecção de reuso.

### 3.2. Roteamento Declarativo (`react-router-dom`)

Configurado com `<BrowserRouter>` em `src/main.jsx` e `<Routes>` em `src/App.jsx` (ver [ADR-003](adr/003-api-prefix-and-react-router-spa.md)):

* **Rotas públicas:** `/login` e `/register` (redirecionam para a aplicação caso o usuário já esteja autenticado).
* **Rotas protegidas (`<ProtectedRoute />` + `AppShell` com `<Sidebar />` e `<Outlet />`):** `/` (`HomePage`), `/tasks` (`TasksPage`) e `/goals` (`GoalsPage`).
* **Fallback:** `*` redireciona para `/`.
* **Navegação:** `<NavLink>` na `Sidebar` (com `aria-current="page"` automático), `<Link>` entre login/cadastro e `useNavigate()` nos botões de ação.

### 3.3. Padrões de UI, Acessibilidade e Tema

* **Modais acessíveis:** `Modal.jsx` e `ConfirmDialog.jsx` utilizam o elemento nativo `<dialog>` (`showModal()` / `close()`), garantindo foco, `aria-modal`, tecla `Esc` e proteção contra fechamento acidental ao arrastar seleção para fora.
* **Erros consistentes:** validação por campo exibida abaixo do input (`FieldError` + `useFormErrors` com `aria-invalid`, `aria-describedby` e foco no primeiro campo inválido); erros gerais e falhas de carregamento em `InlineAlert`; feedbacks de ações rápidas em `Toast` único na raiz.
* **Ícones SVG centralizados:** `Icon.jsx` concentra todos os ícones com `aria-hidden="true"` e `currentColor`.
* **Tema Claro/Escuro:** `<meta name="color-scheme" content="light dark">` com script síncrono anti-FOUC em `public/theme-init.js` (compatível com CSP) e tokens CSS usando `light-dark()`.

---

## 4. Proxy Reverso e Separação SPA vs. API

* **Desenvolvimento (`frontend/vite.config.js`):** proxy único `'/api': 'http://localhost:8080'`.
* **Produção (`frontend/nginx.conf`):**
  * `location /api`, `location /swagger-ui` e `location /v3/api-docs` encaminham para `http://backend:8080` com headers `Host`, `X-Real-IP`, `X-Forwarded-For` e `X-Forwarded-Proto`.
  * `location /` serve os estáticos React com `try_files $uri $uri/ /index.html;`, garantindo que recarregar páginas como `/tasks` ou `/goals` (F5) sempre entregue a SPA sem colidir com a API.
  * Headers de segurança ativos: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` e `Content-Security-Policy` com `script-src 'self'`.

---

## 5. Estratégia de Testes Automatizados

| Camada | Ferramentas | Cobertura atual | Execução |
| :--- | :--- | :--- | :--- |
| **Backend (unitários)** | JUnit 5 + Mockito + AssertJ | **79 testes** em `AuthServiceTest` (8), `JwtServiceTest` (8), `RefreshTokenServiceTest` (9), `GoalServiceTest` (17), `TaskServiceTest` (20) e `GlobalExceptionHandlerTest` (17) | `.\mvnw.cmd test "-Dtest=*ServiceTest,GlobalExceptionHandlerTest"` |
| **Backend (contexto)** | `@SpringBootTest` | `OrganizemeApiApplicationTests` (1 teste validando subida do contexto e conexão JPA/PostgreSQL) | `.\mvnw.cmd test` |
| **Frontend** | Vitest + React Testing Library + `user-event` (`jsdom`) | **57 testes em 12 arquivos** cobrindo `services/` (`api`, `auth`, `tasks`, `goals`), `routes/ProtectedRoute`, `contexts/ToastContext`, `hooks/` (`useTasks`, `useGoals`), `pages/` (`LoginPage`, `TasksPage`, `GoalsPage`) e fluxos integrados em `App.test.jsx` | `npm test` |
