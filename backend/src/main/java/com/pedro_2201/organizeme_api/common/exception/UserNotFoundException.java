package com.pedro_2201.organizeme_api.common.exception;

/**
 * Exceção de domínio lançada quando um usuário esperado não é encontrado no sistema.
 */
public class UserNotFoundException extends RuntimeException {

    public UserNotFoundException() {
        super("Usuário não encontrado.");
    }

    public UserNotFoundException(String message) {
        super(message);
    }
}
