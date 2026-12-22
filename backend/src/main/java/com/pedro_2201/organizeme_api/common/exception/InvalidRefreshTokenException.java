package com.pedro_2201.organizeme_api.common.exception;

/**
 * Exceção de domínio lançada quando um Refresh Token está ausente, expirado,
 * inválido ou foi reutilizado após revogação.
 */
public class InvalidRefreshTokenException extends RuntimeException {

    public InvalidRefreshTokenException() {
        super("Sessão expirada ou inválida. Faça login novamente.");
    }

    public InvalidRefreshTokenException(String message) {
        super(message);
    }
}
