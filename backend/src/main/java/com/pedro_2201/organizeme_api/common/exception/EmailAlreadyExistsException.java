package com.pedro_2201.organizeme_api.common.exception;

/**
 * Exceção de domínio lançada quando há tentativa de cadastro com um e-mail já existente.
 */
public class EmailAlreadyExistsException extends RuntimeException {

    public EmailAlreadyExistsException() {
        super("Email já cadastrado.");
    }

    public EmailAlreadyExistsException(String message) {
        super(message);
    }
}
