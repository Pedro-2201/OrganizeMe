# OrganizeMe — Frontend

Interface web do **OrganizeMe** construída com **React 19** e **Vite 8**, servida em produção via **Nginx**.

> Para visão geral do produto, endpoints da API e execução completa com Docker Compose, consulte o [README principal](../README.md).

---

## Stack

- **React 19** + **Vite 8** + **React Router (`react-router-dom`)**
- **CSS3** com tokens semânticos e tema claro/escuro nativo (`color-scheme` + `light-dark()`)
- **Oxlint** para análise estática
- **Vitest + React Testing Library** (`jsdom` + `@testing-library/user-event`) para testes automatizados
- **Nginx Alpine** (build multi-stage + proxy reverso + headers de segurança/CSP)

---

## Como Executar Localmente

**Pré-requisitos:** Node.js 20.19+ ou 22.12+ (exigido pelo Vite 8) e o backend rodando em `http://localhost:8080`.

```bash
# Instalar dependências
npm install

# Iniciar servidor de desenvolvimento (http://localhost:5173)
npm run dev

# Executar linter (Oxlint)
npm run lint

# Executar testes automatizados (Vitest + React Testing Library)
npm test

# Executar testes em modo watch
npm run test:watch

# Gerar build de produção em dist/
npm run build

# Pré-visualizar o build de produção localmente
npm run preview
```

Em desenvolvimento, o [vite.config.js](vite.config.js) redireciona automaticamente `/api` para `http://localhost:8080`, evitando problemas de CORS, colisão com rotas da SPA (`/tasks`, `/goals`) e permitindo o envio dos cookies `HttpOnly` no mesmo host.

---

## Estrutura de Pastas

```text
frontend/
├── public/
│   └── theme-init.js            # Script síncrono no <head> para evitar FOUC de tema (compatível com CSP)
├── src/
│   ├── components/
│   │   ├── ConfirmDialog.jsx    # Diálogo de confirmação para ações destrutivas
│   │   ├── FieldError.jsx       # Mensagem de erro contextual por campo de formulário
│   │   ├── Icon.jsx             # Catálogo centralizado de ícones SVG (aria-hidden + currentColor)
│   │   ├── InlineAlert.jsx      # Alerta inline (erro/info) com ação de retry e botão fechar
│   │   ├── Modal.jsx            # Modal acessível sobre <dialog> nativo (Esc, foco e backdrop seguro)
│   │   ├── Sidebar.jsx          # Navegação lateral com contadores, perfil e controles de tema/logout
│   │   ├── ThemeToggle.jsx      # Botão de alternância Light/Dark Mode
│   │   └── Toast.jsx            # Região única de notificações flutuantes (pausa no foco/hover)
│   ├── contexts/
│   │   ├── AuthContext.jsx      # Estado global de autenticação e validação de sessão (/api/auth/me)
│   │   ├── ToastContext.jsx     # Estado global de toasts e renderização única do <Toast />
│   │   └── ToastContext.test.jsx # Testes unitários do ToastContext e useToast
│   ├── hooks/
│   │   ├── useAuth.js           # Acesso ao AuthContext
│   │   ├── useFormErrors.js     # Mapeamento de fieldErrors por campo e foco acessível
│   │   ├── useGoals.js          # Estado e operações CRUD de objetivos (/api/goals)
│   │   ├── useGoals.test.js     # Testes unitários do hook useGoals
│   │   ├── useTasks.js          # Estado e operações CRUD de tarefas (/api/tasks)
│   │   ├── useTasks.test.js     # Testes unitários do hook useTasks
│   │   ├── useTheme.js          # Gerenciamento de tema (sistema + override em localStorage)
│   │   └── useToast.js          # Acesso ao ToastContext
│   ├── pages/
│   │   ├── HomePage.jsx         # Dashboard com resumo, prioridades do dia e objetivos ativos
│   │   ├── TasksPage.jsx        # Listagem, busca, filtros e CRUD de tarefas
│   │   ├── TasksPage.test.jsx   # Testes RTL das operações de tasks
│   │   ├── GoalsPage.jsx        # Listagem, busca, filtros, prazos e CRUD de objetivos
│   │   ├── GoalsPage.test.jsx   # Testes RTL das operações de goals
│   │   ├── LoginPage.jsx        # Tela de autenticação
│   │   ├── LoginPage.test.jsx   # Testes RTL de autenticação e validação de login
│   │   └── RegisterPage.jsx     # Tela de cadastro com medidor de força de senha
│   ├── routes/
│   │   ├── ProtectedRoute.jsx   # Guarda de rota que exige autenticação e preserva destino pós-login
│   │   └── ProtectedRoute.test.jsx # Testes RTL dos estados de loading, redirect e acesso liberado
│   ├── services/
│   │   ├── api.js               # Cliente HTTP centralizado (apiFetch + refresh single-flight + ApiError + handler 401/403)
│   │   ├── api.test.js          # Testes unitários de renovação automática e deduplicação no apiFetch
│   │   ├── auth.js              # Operações HTTP de autenticação (/api/auth/*)
│   │   ├── auth.test.js         # Testes unitários do serviço de autenticação
│   │   ├── goals.js             # Operações HTTP de objetivos (/api/goals/*)
│   │   ├── goals.test.js        # Testes unitários do serviço de objetivos
│   │   ├── tasks.js             # Operações HTTP de tarefas (/api/tasks/*)
│   │   └── tasks.test.js        # Testes unitários do serviço de tarefas
│   ├── test/
│   │   └── setup.js             # Configuração global (@testing-library/jest-dom + polyfills jsdom)
│   ├── App.jsx                  # Composição da aplicação, estado de dados e roteamento por hash
│   ├── App.test.jsx             # Testes integrados de login, tasks e goals com mock de fetch
│   ├── App.css                  # Tokens de tema e estilos da aplicação
│   └── main.jsx                 # Ponto de entrada React
├── Dockerfile                   # Build multi-stage (Node 20 -> Nginx Alpine)
├── nginx.conf                   # SPA fallback, proxy reverso e headers de segurança/CSP
└── vite.config.js               # Configuração do Vite e proxy local
```

---

## Convenções e Padrões Adotados

- **Comunicação com a API (`apiFetch`)**: todas as requisições passam por `src/services/api.js` com `credentials: 'include'` (cookies `HttpOnly`, sem armazenamento de JWT no `localStorage`). Ao receber `401`, o cliente dispara automaticamente `POST /auth/refresh` com deduplicação concorrente (`single-flight`) e repete a requisição original; se a renovação falhar, aciona o tratamento centralizado de sessão expirada (`401`/`403`).
- **Exibição de Erros Unificada**:
  - **Formulários, modais e falhas de carregamento:** erros de validação (`fieldErrors`) são exibidos diretamente abaixo de cada campo (`FieldError` + `aria-invalid`/`aria-describedby` + foco automático no primeiro campo inválido), enquanto erros gerais ou de carregamento usam `InlineAlert` (com botão *Tentar novamente* para falhas de carregamento).
  - **Mutações rápidas fora de modais (concluir/excluir):** notificadas exclusivamente via `Toast` montado uma única vez na raiz (`App.jsx`).
- **Tema Claro/Escuro**: controlado por `<meta name="color-scheme" content="light dark">` sincronizado no CSS via `:root:has(...)` e `light-dark()`, com fallback `@media (prefers-color-scheme: dark)` e persistência em `localStorage` (`color-scheme`).
- **Ícones e Acessibilidade**: todos os ícones ficam centralizados em `Icon.jsx` como SVGs decorativos (`aria-hidden="true"`), enquanto os nomes acessíveis ficam nos botões/controles que os envolvem. Modais usam `<dialog>` nativo via `showModal()`.

---

## Build com Docker e Nginx

O [Dockerfile](Dockerfile) gera o bundle estático com `npm run build` e serve `dist/` pelo Nginx usando [nginx.conf](nginx.conf), que configura:

- `try_files $uri $uri/ /index.html` para roteamento SPA;
- Proxy reverso para `/api`, `/swagger-ui` e `/v3/api-docs` no container `backend:8080` (sem colidir com as rotas SPA `/tasks` e `/goals`);
- Headers de segurança (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e `Content-Security-Policy` com `script-src 'self'`).
