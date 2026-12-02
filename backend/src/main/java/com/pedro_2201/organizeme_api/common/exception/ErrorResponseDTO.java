package com.pedro_2201.organizeme_api.common.exception;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Formato padronizado das respostas JSON de erro retornadas pela API.
 */
@Schema(description = "Resposta padronizada de erro da API")
public record ErrorResponseDTO(
        @Schema(description = "Data e hora em que o erro ocorreu", example = "2026-12-01T14:00:00")
        LocalDateTime timestamp,

        @Schema(description = "Código numérico do status HTTP", example = "404")
        int status,

        @Schema(description = "Descrição padrão do status HTTP", example = "Not Found")
        String error,

        @Schema(description = "Mensagem descritiva do erro para exibição ao cliente", example = "Tarefa não encontrada com o ID: 10")
        String message,

        @Schema(description = "Caminho da requisição que gerou o erro", example = "/tasks/10")
        String path,

        @Schema(description = "Mapa de erros de validação por campo (presente apenas em erros de validação)", nullable = true)
        @JsonInclude(JsonInclude.Include.NON_NULL) // Omite o campo do JSON quando não houver erros por campo
        Map<String, String> fieldErrors
) {
    // Fábrica para erros gerais (sem mapa de validação por campo)
    public static ErrorResponseDTO of(HttpStatus status, String message, String path) {
        return new ErrorResponseDTO(
                LocalDateTime.now(),
                status.value(),
                status.getReasonPhrase(),
                message,
                path,
                null
        );
    }

    // Fábrica para erros de validação com detalhamento por campo
    public static ErrorResponseDTO ofValidation(String message, String path, Map<String, String> fieldErrors) {
        return new ErrorResponseDTO(
                LocalDateTime.now(),
                HttpStatus.BAD_REQUEST.value(),
                HttpStatus.BAD_REQUEST.getReasonPhrase(),
                message,
                path,
                fieldErrors
        );
    }
}
