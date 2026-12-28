# Architecture Decision Records (ADRs)

Este diretório registra as principais decisões técnicas e arquiteturais adotadas no **OrganizeMe**, preservando o contexto, as alternativas avaliadas e as consequências de cada escolha.

## Formato dos Registros

Cada ADR segue uma estrutura concisa:
- **Status:** `Aceito`, `Substituído` ou `Proposto`
- **Data:** data de consolidação do registro
- **Contexto:** problema ou requisito que motivou a decisão
- **Decisão:** solução escolhida
- **Alternativas Consideradas:** opções avaliadas e por que foram descartadas
- **Consequências:** benefícios e trade-offs assumidos

## Índice

| ID | Título | Status |
| :---: | :--- | :---: |
| [001](001-jwt-httponly-cookie-and-refresh-rotation.md) | Autenticação com Access Token curto e Refresh Token rotacionado em cookies `HttpOnly` | Aceito |
| [002](002-package-by-feature-and-dto-contracts.md) | Organização `Package-by-Feature`, injeção por construtor e contratos com DTOs (Java Records) | Aceito |
| [003](003-api-prefix-and-react-router-spa.md) | Padronização do prefixo `/api` em conjunto com roteamento declarativo (`react-router-dom`) | Aceito |
| [004](004-global-exception-handling-contract.md) | Contrato unificado de erros (`ErrorResponseDTO`) entre backend, Spring Security e frontend | Aceito |
