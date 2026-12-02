package com.pedro_2201.organizeme_api.common.exception;

/**
 * Exceção de domínio lançada quando uma tarefa (Task) não é encontrada
 * ou não pertence ao usuário autenticado.
 */
public class TaskNotFoundException extends RuntimeException {

    public TaskNotFoundException(Long id) {
        super("Tarefa não encontrada com o ID: " + id);
    }
}
