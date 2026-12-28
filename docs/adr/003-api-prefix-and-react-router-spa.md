# ADR-003: Padronização do prefixo `/api` em conjunto com roteamento declarativo (`react-router-dom`)

- **Status:** Aceito
- **Data:** 2026-12-28

## Contexto

O frontend utilizava roteamento manual por hash (`#inicio`, `#tasks`, `#objetivos`, `#login`, `#cadastro`), enquanto o backend expunha rotas sem prefixo (`/auth`, `/tasks`, `/goals`). Ao migrar para URLs limpas com `react-router-dom`, recarregar a página em `/tasks` ou `/goals` (F5) causaria colisão direta com os blocos de proxy do Vite e do Nginx, enviando a navegação do navegador para a API REST em vez da SPA.

## Decisão

Executar ambas as mudanças em conjunto:

1. **Prefixo `/api` no backend:** `AuthController` (`/api/auth`), `TaskController` (`/api/tasks`) e `GoalController` (`/api/goals`), atualizando o `permitAll()` no `SecurityConfig` e o escopo do cookie de refresh para `Path=/api/auth`.
2. **Proxy reverso unificado:** substituir os proxies individuais `/auth`, `/tasks` e `/goals` por um único `/api` em `frontend/vite.config.js` e `frontend/nginx.conf`, mantendo `try_files $uri $uri/ /index.html;` para rotas SPA.
3. **Roteamento declarativo no frontend:** adotar `react-router-dom` com `<BrowserRouter>`, `<Routes>`, `<NavLink>` (com `aria-current="page"`), `<Outlet />` e componente `<ProtectedRoute />` que preserva a rota original (`state.from`) para redirecionamento pós-login.

## Alternativas Consideradas

- **Manter hash routing (`HashRouter`):** evitaria a colisão no Nginx, mas geraria URLs piores (`/#/tasks`) e não aproveitaria `try_files` já configurado.
- **Migrar apenas o frontend sem prefixar `/api`:** quebraria recarregamento direto (F5) e acesso por URL em `/tasks` e `/goals`.

## Consequências

- **Positivas:** URLs limpas e compartilháveis, separação clara entre tráfego de API (`/api/*`) e navegação SPA, proxy mais enxuto no Vite/Nginx e histórico do navegador nativo.
- **Trade-offs:** exige manter o fallback SPA (`try_files`) no servidor de produção e atualizar clientes externos que consumiam os endpoints antigos sem `/api`.
