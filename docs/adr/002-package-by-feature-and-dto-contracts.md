# ADR-002: Organização `Package-by-Feature`, injeção por construtor e contratos com DTOs

- **Status:** Aceito
- **Data:** 2026-12-28

## Contexto

À medida que uma aplicação Spring Boot cresce com múltiplos domínios (`auth`, `goal`, `task` e futuros módulos), agrupar arquivos apenas por camada técnica (`controller/`, `service/`, `repository/`) espalha arquivos relacionados em pacotes distantes. Além disso, expor entidades JPA diretamente nas respostas HTTP ou usar `@Autowired` em atributos reduz segurança, acoplamento limpo e testabilidade.

## Decisão

1. **Estrutura `Package-by-Feature`:** cada domínio encapsula seus próprios pacotes `controller`, `dto`, `model`, `repository` e `service` (`auth/`, `goal/`, `task/`). Apenas recursos transversais ficam em `common/` (`config/`, `exception/`).
2. **Injeção por construtor (`private final`):** adotada em controllers, services, filtros e configurações (com `@RequiredArgsConstructor` ou construtor explícito para `@Value`), garantindo imutabilidade e testabilidade unitária sem subir o container Spring.
3. **Contratos imutáveis com Java Records:** entradas e saídas usam `*RequestDTO` e `*ResponseDTO` com Jakarta Bean Validation (`@Valid`) e mapeadores explícitos `fromEntity(...)`.
4. **Isolamento multi-tenant nos serviços:** todas as consultas e mutações filtram pelo `@AuthenticationPrincipal User` via `findByUser(user)` e `findByIdAndUser(id, user).orElseThrow(...)`, nunca usando `getReferenceById()`.

## Alternativas Consideradas

- **`Package-by-Layer`:** simples no início, mas gera baixa coesão à medida que novos módulos são adicionados.
- **Expor entidades JPA diretamente:** risco de *mass assignment / over-posting*, vazamento de campos internos e recursão infinita na serialização JSON.
- **`@Autowired` em atributo:** dificulta instanciação direta em testes unitários e oculta acoplamento excessivo.

## Consequências

- **Positivas:** alta coesão por domínio, contratos HTTP desacoplados do schema do banco, proteção contra acesso cruzado entre contas (IDOR) e suíte rápida de testes unitários com Mockito.
- **Trade-offs:** pequeno boilerplate adicional para declarar DTOs e métodos de mapeamento `fromEntity(...)`.
