package com.pedro_2201.organizeme_api.common.exception;

/**
 * Exceção de domínio lançada quando uma meta (Goal) não é encontrada
 * ou não pertence ao usuário autenticado.
 */
public class GoalNotFoundException extends RuntimeException {

    public GoalNotFoundException(Long id) {
        super("Meta não encontrada com o ID: " + id);
    }
}
