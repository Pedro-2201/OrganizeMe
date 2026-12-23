package com.pedro_2201.organizeme_api.common.exception;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.BindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler handler;
    private MockHttpServletRequest request;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler();
        request = new MockHttpServletRequest("GET", "/api/tasks/10");
    }

    @Test
    @DisplayName("Deve retornar 404 para TaskNotFoundException")
    void shouldHandleTaskNotFound() {
        ResponseEntity<ErrorResponseDTO> response = handler.handleTaskNotFound(
                new TaskNotFoundException(10L),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(404);
        assertThat(response.getBody().error()).isEqualTo("Not Found");
        assertThat(response.getBody().message()).isEqualTo("Tarefa não encontrada com o ID: 10");
        assertThat(response.getBody().path()).isEqualTo("/api/tasks/10");
        assertThat(response.getBody().fieldErrors()).isNull();
        assertThat(response.getBody().timestamp()).isNotNull();
    }

    @Test
    @DisplayName("Deve retornar 404 para GoalNotFoundException")
    void shouldHandleGoalNotFound() {
        request.setRequestURI("/api/goals/20");
        ResponseEntity<ErrorResponseDTO> response = handler.handleGoalNotFound(
                new GoalNotFoundException(20L),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Meta não encontrada com o ID: 20");
        assertThat(response.getBody().path()).isEqualTo("/api/goals/20");
    }

    @Test
    @DisplayName("Deve retornar 404 para UserNotFoundException")
    void shouldHandleUserNotFound() {
        request.setRequestURI("/api/auth/login");
        ResponseEntity<ErrorResponseDTO> response = handler.handleUserNotFound(
                new UserNotFoundException(),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Usuário não encontrado.");
        assertThat(response.getBody().path()).isEqualTo("/api/auth/login");
    }

    @Test
    @DisplayName("Deve retornar 404 para NoResourceFoundException")
    void shouldHandleNoResourceFound() {
        request.setRequestURI("/rota-inexistente");
        NoResourceFoundException ex = new NoResourceFoundException(HttpMethod.GET, "/rota-inexistente");

        ResponseEntity<ErrorResponseDTO> response = handler.handleNoResourceFound(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(404);
        assertThat(response.getBody().message()).isEqualTo("Recurso não encontrado.");
        assertThat(response.getBody().path()).isEqualTo("/rota-inexistente");
    }

    @Test
    @DisplayName("Deve retornar 405 para HttpRequestMethodNotSupportedException")
    void shouldHandleMethodNotSupported() {
        request.setMethod("DELETE");
        request.setRequestURI("/api/auth/me");
        HttpRequestMethodNotSupportedException ex = new HttpRequestMethodNotSupportedException("DELETE");

        ResponseEntity<ErrorResponseDTO> response = handler.handleMethodNotSupported(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.METHOD_NOT_ALLOWED);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(405);
        assertThat(response.getBody().error()).isEqualTo("Method Not Allowed");
        assertThat(response.getBody().message()).isEqualTo("Método HTTP 'DELETE' não suportado para este endpoint.");
        assertThat(response.getBody().path()).isEqualTo("/api/auth/me");
    }

    @Test
    @DisplayName("Deve retornar 409 para EmailAlreadyExistsException")
    void shouldHandleEmailAlreadyExists() {
        request.setRequestURI("/api/auth/register");
        ResponseEntity<ErrorResponseDTO> response = handler.handleEmailAlreadyExists(
                new EmailAlreadyExistsException(),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(409);
        assertThat(response.getBody().message()).isEqualTo("Email já cadastrado.");
    }

    @Test
    @DisplayName("Deve retornar 409 com mensagem segura para DataIntegrityViolationException")
    void shouldHandleDataIntegrityViolation() {
        DataIntegrityViolationException ex = new DataIntegrityViolationException("duplicate key value violates unique constraint");

        ResponseEntity<ErrorResponseDTO> response = handler.handleDataIntegrityViolation(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message())
                .isEqualTo("Conflito de dados: o registro informado já existe ou viola uma restrição de integridade.")
                .doesNotContain("unique constraint");
    }

    @Test
    @DisplayName("Deve retornar 400 para IllegalArgumentException")
    void shouldHandleIllegalArgument() {
        ResponseEntity<ErrorResponseDTO> response = handler.handleIllegalArgument(
                new IllegalArgumentException("Argumento inválido informado."),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Argumento inválido informado.");
    }

    @Test
    @DisplayName("Deve retornar 400 para HttpMessageNotReadableException")
    void shouldHandleHttpMessageNotReadable() {
        HttpMessageNotReadableException ex = mock(HttpMessageNotReadableException.class);

        ResponseEntity<ErrorResponseDTO> response = handler.handleHttpMessageNotReadable(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Corpo da requisição inválido ou com valores não permitidos.");
    }

    @Test
    @DisplayName("Deve retornar 400 para MethodArgumentTypeMismatchException")
    void shouldHandleTypeMismatch() {
        MethodArgumentTypeMismatchException ex = mock(MethodArgumentTypeMismatchException.class);
        when(ex.getName()).thenReturn("id");

        ResponseEntity<ErrorResponseDTO> response = handler.handleTypeMismatch(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Parâmetro 'id' com valor inválido.");
    }

    @Test
    @DisplayName("Deve retornar 400 para MissingServletRequestParameterException")
    void shouldHandleMissingRequestParameter() {
        MissingServletRequestParameterException ex =
                new MissingServletRequestParameterException("page", "int");

        ResponseEntity<ErrorResponseDTO> response = handler.handleMissingRequestParameter(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(400);
        assertThat(response.getBody().message()).isEqualTo("Parâmetro obrigatório 'page' não informado.");
    }

    @Test
    @DisplayName("Deve retornar 401 para BadCredentialsException")
    void shouldHandleBadCredentials() {
        request.setRequestURI("/api/auth/login");
        ResponseEntity<ErrorResponseDTO> response = handler.handleBadCredentials(
                new BadCredentialsException("Bad credentials"),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Email ou senha incorretos.");
    }

    @Test
    @DisplayName("Deve retornar 401 para InvalidRefreshTokenException")
    void shouldHandleInvalidRefreshToken() {
        request.setRequestURI("/api/auth/refresh");
        ResponseEntity<ErrorResponseDTO> response = handler.handleInvalidRefreshToken(
                new InvalidRefreshTokenException("Sessão revogada por segurança. Faça login novamente."),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(401);
        assertThat(response.getBody().message()).isEqualTo("Sessão revogada por segurança. Faça login novamente.");
        assertThat(response.getBody().path()).isEqualTo("/api/auth/refresh");
    }

    @Test
    @DisplayName("Deve retornar 400 com mensagem do campo quando houver apenas 1 erro de validação")
    void shouldHandleValidationWithSingleFieldError() {
        BindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "taskRequest");
        bindingResult.addError(new FieldError("taskRequest", "title", "O título da tarefa é obrigatório"));
        MethodArgumentNotValidException ex = mock(MethodArgumentNotValidException.class);
        when(ex.getBindingResult()).thenReturn(bindingResult);

        ResponseEntity<ErrorResponseDTO> response = handler.handleValidation(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("O título da tarefa é obrigatório");
        assertThat(response.getBody().fieldErrors())
                .containsExactly(Map.entry("title", "O título da tarefa é obrigatório"));
    }

    @Test
    @DisplayName("Deve retornar 400 com todos os fieldErrors preservando ordem e primeira mensagem por campo")
    void shouldHandleValidationWithMultipleAndDuplicateFieldErrors() {
        BindingResult bindingResult = new BeanPropertyBindingResult(new Object(), "registerRequest");
        bindingResult.addError(new FieldError("registerRequest", "email", "Email inválido"));
        bindingResult.addError(new FieldError("registerRequest", "email", "Segundo erro ignorado"));
        bindingResult.addError(new FieldError("registerRequest", "password", "A senha deve ter no mínimo 6 caracteres"));
        MethodArgumentNotValidException ex = mock(MethodArgumentNotValidException.class);
        when(ex.getBindingResult()).thenReturn(bindingResult);

        ResponseEntity<ErrorResponseDTO> response = handler.handleValidation(ex, request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().message()).isEqualTo("Um ou mais campos possuem valores inválidos.");
        assertThat(response.getBody().fieldErrors())
                .containsExactly(
                        Map.entry("email", "Email inválido"),
                        Map.entry("password", "A senha deve ter no mínimo 6 caracteres")
                );
    }

    @Test
    @DisplayName("Deve retornar status e motivo corretos para ResponseStatusException")
    void shouldHandleResponseStatusWithAndWithoutReason() {
        ResponseEntity<ErrorResponseDTO> withReason = handler.handleResponseStatus(
                new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Regra violada."),
                request
        );
        ResponseEntity<ErrorResponseDTO> withoutReason = handler.handleResponseStatus(
                new ResponseStatusException(HttpStatus.FORBIDDEN),
                request
        );

        assertThat(withReason.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
        assertThat(withReason.getBody()).isNotNull();
        assertThat(withReason.getBody().status()).isEqualTo(422);
        assertThat(withReason.getBody().message()).isEqualTo("Regra violada.");

        assertThat(withoutReason.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(withoutReason.getBody()).isNotNull();
        assertThat(withoutReason.getBody().status()).isEqualTo(403);
        assertThat(withoutReason.getBody().message()).isEqualTo("Erro na requisição.");
    }

    @Test
    @DisplayName("Deve retornar 500 com mensagem neutra sem vazar detalhes internos para Exception genérica")
    void shouldHandleUnexpectedExceptionWithoutLeakingDetails() {
        ResponseEntity<ErrorResponseDTO> response = handler.handleUnexpectedException(
                new RuntimeException("Erro sensível de banco de dados"),
                request
        );

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(500);
        assertThat(response.getBody().error()).isEqualTo("Internal Server Error");
        assertThat(response.getBody().message())
                .isEqualTo("Erro interno. Tente novamente.")
                .doesNotContain("banco de dados");
    }
}
