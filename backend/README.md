# OrganizeMe — Backend

API RESTful do **OrganizeMe** construída com **Java 21**, **Spring Boot 3.4.3**, **Spring Security (JWT)**, **Spring Data JPA** e **PostgreSQL 16**.

> Para visão geral do produto, execução full-stack com Docker Compose e lista consolidada de endpoints, consulte o [README principal](../README.md).

---

## Stack

- **Java 21** + **Spring Boot 3.4.3**
- **Spring Web** + **Spring Data JPA** (Hibernate + PostgreSQL 16)
- **Spring Security** + **JJWT 0.12.6** (autenticação stateless via JWT)
- **Jakarta Bean Validation** (`spring-boot-starter-validation`)
- **Springdoc OpenAPI 2.8.5** (Swagger UI e especificação OpenAPI 3)
- **Lombok** + **Spring Boot DevTools**
- **JUnit 5, Mockito e AssertJ** (`spring-boot-starter-test`) para testes unitários e de contexto

---

## Pré-requisitos e Execução Local

**Pré-requisitos:**
- **Java 21 (JDK)**
- **PostgreSQL 16** em execução na porta `5432` com o banco `organizeme` criado:
  ```sql
  CREATE DATABASE organizeme;
  ```

### Comandos via Maven Wrapper

Não é necessário ter o Maven instalado globalmente; utilize o wrapper incluído em `backend/`:

**Linux / macOS:**
```bash
cd backend

# Iniciar a API em http://localhost:8080
./mvnw spring-boot:run

# Executar os testes automatizados (suíte completa; requer PostgreSQL ativo)
./mvnw test

# Executar apenas os testes unitários (sem depender do PostgreSQL)
./mvnw test -Dtest="*ServiceTest,GlobalExceptionHandlerTest"

# Gerar o pacote .jar em target/
./mvnw clean package
```

**Windows (PowerShell / CMD):**
```powershell
cd backend

# Iniciar a API em http://localhost:8080
.\mvnw.cmd spring-boot:run

# Executar os testes automatizados (suíte completa; requer PostgreSQL ativo)
.\mvnw.cmd test

# Executar apenas os testes unitários (sem depender do PostgreSQL)
.\mvnw.cmd test "-Dtest=*ServiceTest,GlobalExceptionHandlerTest"

# Gerar o pacote .jar em target/
.\mvnw.cmd clean package
```

> **Perfis Spring:** caso utilize perfis específicos (ex.: `dev`, `prod`), defina `SPRING_PROFILES_ACTIVE=<perfil>` ou passe `-Dspring-boot.run.profiles=<perfil>` ao executar o `spring-boot:run`.

---

## Variáveis de Ambiente e Configuração

As configurações padrão estão em [application.properties](src/main/resources/application.properties) e podem ser sobrescritas por variáveis de ambiente:

| Variável | Propriedade Spring | Valor Padrão (Dev) | Observação |
| --- | --- | --- | --- |
| `SPRING_DATASOURCE_URL` | `spring.datasource.url` | `jdbc:postgresql://localhost:5432/organizeme` | URL JDBC do PostgreSQL |
| `SPRING_DATASOURCE_USERNAME` | `spring.datasource.username` | `postgres` | Usuário do banco |
| `SPRING_DATASOURCE_PASSWORD` | `spring.datasource.password` | `123` | **Substituir em produção** |
| `JWT_SECRET` | `jwt.secret` | Chave padrão de desenvolvimento | **Substituir em produção** (mín. 256 bits) |
| `JWT_EXPIRATION` | `jwt.expiration` | `900000` (15 minutos) | Tempo de expiração do Access Token em milissegundos |
| `JWT_REFRESH_EXPIRATION` | `jwt.refresh-expiration` | `604800000` (7 dias) | Tempo de expiração do Refresh Token em milissegundos |

Outras definições atuais em `application.properties`:
- `server.port=8080`
- `spring.jpa.hibernate.ddl-auto=update`
- `springdoc.swagger-ui.tags-sorter=alpha`, `operations-sorter=method` e `persist-authorization=true` (ordenação alfabética de grupos, ordenação por método HTTP e persistência do token no Swagger UI)

---

## Documentação da API (Swagger / OpenAPI)

Os contratos HTTP são gerados automaticamente a partir das anotações nos controllers e DTOs (`@Tag`, `@Operation`, `@ApiResponses`, `@Parameter`, `@Schema`) e configurados globalmente em [OpenApiConfig.java](src/main/java/com/pedro_2201/organizeme_api/common/config/OpenApiConfig.java).

Com a aplicação em execução, a documentação interativa fica disponível publicamente em:

- **Local (`mvnw spring-boot:run`):**
  - Swagger UI: `http://localhost:8080/swagger-ui.html`
  - OpenAPI JSON: `http://localhost:8080/v3/api-docs`
- **Via Docker Compose / Nginx:**
  - Swagger UI: `http://localhost/swagger-ui.html`

Para testar rotas protegidas (`/auth/me`, `/goals`, `/tasks`) no Swagger UI:
1. Execute `POST /auth/login` (o navegador armazena automaticamente o cookie `HttpOnly` `organizeme_token` no mesmo domínio), **ou**
2. Copie o `token` retornado no login/cadastro e cole no botão **Authorize** (`bearerAuth`) no topo da página.

---

## Estrutura de Pastas

O código segue organização **Package-by-Feature** (agrupado por domínio de negócio):

```text
backend/
├── src/main/java/com/pedro_2201/organizeme_api/
│   ├── OrganizemeApiApplication.java
│   ├── common/
│   │   ├── config/          # OpenApiConfig (metadados da API e esquemas JWT/Cookie no Swagger)
│   │   └── exception/       # GlobalExceptionHandler, ErrorResponseDTO e exceções de domínio (NotFound, EmailAlreadyExists, InvalidRefreshToken)
│   ├── auth/
│   │   ├── config/          # ApplicationConfig, SecurityConfig, RestAuthenticationEntryPoint, RestAccessDeniedHandler
│   │   ├── controller/      # AuthController (/api/auth/register, /login, /refresh, /logout, /me)
│   │   ├── dto/             # AuthResponseDTO, LoginRequestDTO, RegisterRequestDTO
│   │   ├── filter/          # JwtAuthFilter (lê cookie HttpOnly ou header Bearer)
│   │   ├── model/           # User (implementa UserDetails), RefreshToken (hash SHA-256 + familyId)
│   │   ├── repository/      # UserRepository, RefreshTokenRepository
│   │   └── service/         # AuthService, JwtService, RefreshTokenService
│   ├── goal/
│   │   ├── controller/      # GoalController (/api/goals)
│   │   ├── dto/             # GoalRequestDTO, GoalResponseDTO
│   │   ├── model/           # Goal
│   │   ├── repository/      # GoalRepository
│   │   └── service/         # GoalService
│   └── task/
│       ├── controller/      # TaskController (/api/tasks)
│       ├── dto/             # TaskRequestDTO, TaskResponseDTO
│       ├── model/           # Task, Enum Priority (LOW, MEDIUM, HIGH)
│       ├── repository/      # TaskRepository
│       └── service/         # TaskService
├── src/main/resources/
│   └── application.properties
├── src/test/java/com/pedro_2201/organizeme_api/
│   ├── OrganizemeApiApplicationTests.java
│   ├── common/
│   │   └── exception/       # GlobalExceptionHandlerTest
│   ├── auth/
│   │   └── service/         # AuthServiceTest, JwtServiceTest, RefreshTokenServiceTest
│   ├── goal/
│   │   └── service/         # GoalServiceTest
│   └── task/
│       └── service/         # TaskServiceTest
├── Dockerfile               # Build multi-stage (Maven + Eclipse Temurin JRE 21)
├── mvnw / mvnw.cmd          # Maven Wrapper
└── pom.xml
```

---

## Convenções e Segurança

- **Autenticação com Access Token Curto + Refresh Token (`HttpOnly`):** os endpoints `/api/auth/login` e `/api/auth/register` emitem dois cookies (`HttpOnly`, `SameSite=Lax`, com flag `Secure` ativada automaticamente sob HTTPS ou `X-Forwarded-Proto: https`):
  - `organizeme_token` (`Path=/`, padrão **15 min**) — Access Token JWT aceito pelo `JwtAuthFilter` (cookie ou `Authorization: Bearer <token>`).
  - `organizeme_refresh_token` (`Path=/api/auth`, padrão **7 dias**) — Refresh Token opaco persistido no PostgreSQL apenas como **hash SHA-256** (`refresh_tokens`). A cada `POST /api/auth/refresh`, o token é rotacionado; o reuso de um token já revogado invalida toda a família (`family_id`). No `POST /api/auth/logout`, a família é revogada no banco e ambos os cookies são limpos.
- **Isolamento por Usuário:** todas as consultas e mutações de `Goals` e `Tasks` filtram pelo `@AuthenticationPrincipal User` autenticado (`findByUser`, `findByIdAndUser`), impedindo acesso a registros de outros usuários e validando a titularidade da meta vinculada à tarefa.
- **Contratos com DTOs:** entradas e saídas usam Java Records (`*RequestDTO` e `*ResponseDTO`) com Jakarta Bean Validation (`@Valid`) e tratamento centralizado de exceções em `@RestControllerAdvice`.

---

## Build com Docker

O [Dockerfile](Dockerfile) utiliza build **multi-stage**:

1. **Estágio `builder` (`maven:3.9-eclipse-temurin-21-alpine`):** baixa dependências offline (`mvn dependency:go-offline -B`) e empacota a aplicação (`mvn clean package -DskipTests`).
2. **Estágio final (`eclipse-temurin:21-jre-alpine`):** copia apenas o `.jar` gerado para `app.jar` e expõe a porta `8080`.
