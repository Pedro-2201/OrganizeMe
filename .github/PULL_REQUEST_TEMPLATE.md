## Resumo

Descreva de forma objetiva o que foi alterado e o motivo desta mudança.

## Tipo de mudança

- [ ] `feat` (nova funcionalidade)
- [ ] `fix` (correção de bug)
- [ ] `refactor` (refatoração sem alteração de comportamento)
- [ ] `test` (adição ou ajuste de testes)
- [ ] `docs` (documentação)
- [ ] `chore` (configuração, build, infra)

## Como validar

- **Backend:** `./mvnw test` (ou `.\mvnw.cmd test` no Windows)
- **Frontend:** `npm run lint`, `npm test` e `npm run build`

## Checklist — Fonte Única de Verdade

- [ ] **Contratos HTTP / OpenAPI:** anotações Swagger (`@Tag`, `@Operation`, `@ApiResponses`, `@Parameter`, `@Schema`) atualizadas caso rotas, payloads ou status HTTP tenham mudado.
- [ ] **Variáveis de ambiente:** `.env.example`, `docker-compose.yml` e `application.properties` sincronizados caso alguma variável ou configuração tenha mudado.
- [ ] **Documentação:** `README.md`, `backend/README.md` e/ou `frontend/README.md` atualizados caso estrutura, scripts ou comportamento público tenham mudado.
- [ ] **Testes e qualidade:** testes automatizados adicionados/atualizados e passando (`mvnw test`, `npm run lint`, `npm test`, `npm run build`).
