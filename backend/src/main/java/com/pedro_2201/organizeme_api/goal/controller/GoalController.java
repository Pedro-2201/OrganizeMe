package com.pedro_2201.organizeme_api.goal.controller;

import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.goal.dto.GoalRequestDTO;
import com.pedro_2201.organizeme_api.goal.dto.GoalResponseDTO;
import com.pedro_2201.organizeme_api.goal.service.GoalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

@Tag(name = "Metas", description = "Gerenciamento de metas pessoais (Goals) do usuário autenticado") // Agrupamento no Swagger UI
@RestController
@RequestMapping("/api/goals")
@RequiredArgsConstructor // Gera construtor com o campo 'final' para injeção de dependências
public class GoalController {

    private final GoalService goalService; // Injeta o serviço para usar os métodos de negócio

    @Operation(summary = "Listar metas", description = "Retorna todas as metas pertencentes ao usuário autenticado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Lista de metas retornada com sucesso"),
            @ApiResponse(responseCode = "401", description = "Não autenticado ou token inválido/expirado", content = @Content)
    })
    @GetMapping // Define o endpoint GET /api/goals - lista as metas do usuário autenticado
    public ResponseEntity<List<GoalResponseDTO>> findAll(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(goalService.getAllGoals(user));
    }

    @Operation(summary = "Buscar meta por ID", description = "Retorna os detalhes de uma meta específica pertencente ao usuário autenticado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Meta encontrada com sucesso"),
            @ApiResponse(responseCode = "401", description = "Não autenticado ou token inválido/expirado", content = @Content),
            @ApiResponse(responseCode = "404", description = "Meta não encontrada ou pertencente a outro usuário", content = @Content)
    })
    @GetMapping("/{id}") // Define o endpoint GET /api/goals/{id} - busca uma meta por ID do usuário autenticado
    public ResponseEntity<GoalResponseDTO> findById(
            @Parameter(description = "ID da meta", example = "1") @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(goalService.getGoalById(id, user));
    }

    @Operation(summary = "Criar meta", description = "Cria uma nova meta vinculada ao usuário autenticado.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Meta criada com sucesso"),
            @ApiResponse(responseCode = "400", description = "Dados inválidos na requisição", content = @Content),
            @ApiResponse(responseCode = "401", description = "Não autenticado ou token inválido/expirado", content = @Content)
    })
    @PostMapping // Define o endpoint POST /api/goals - cria uma nova meta para o usuário autenticado
    public ResponseEntity<GoalResponseDTO> create(
            @Valid @RequestBody GoalRequestDTO request,
            @AuthenticationPrincipal User user
    ) {
        GoalResponseDTO createdGoal = goalService.createGoal(request, user);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(createdGoal.id())
                .toUri();
        return ResponseEntity.created(location).body(createdGoal);
    }

    @Operation(summary = "Atualizar meta", description = "Atualiza os dados de uma meta existente pertencente ao usuário autenticado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Meta atualizada com sucesso"),
            @ApiResponse(responseCode = "400", description = "Dados inválidos na requisição", content = @Content),
            @ApiResponse(responseCode = "401", description = "Não autenticado ou token inválido/expirado", content = @Content),
            @ApiResponse(responseCode = "404", description = "Meta não encontrada ou pertencente a outro usuário", content = @Content)
    })
    @PutMapping("/{id}") // Define o endpoint PUT /api/goals/{id} - atualiza uma meta existente do usuário autenticado
    public ResponseEntity<GoalResponseDTO> update(
            @Parameter(description = "ID da meta", example = "1") @PathVariable Long id,
            @Valid @RequestBody GoalRequestDTO request,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(goalService.updateGoal(id, request, user));
    }

    @Operation(summary = "Alternar conclusão da meta", description = "Inverte o status de conclusão (completed) de uma meta do usuário autenticado.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Status da meta alterado com sucesso"),
            @ApiResponse(responseCode = "401", description = "Não autenticado ou token inválido/expirado", content = @Content),
            @ApiResponse(responseCode = "404", description = "Meta não encontrada ou pertencente a outro usuário", content = @Content)
    })
    @PatchMapping("/{id}/toggle") // Define o endpoint PATCH /api/goals/{id}/toggle - alterna conclusão da meta
    public ResponseEntity<GoalResponseDTO> toggleCompleted(
            @Parameter(description = "ID da meta", example = "1") @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        return ResponseEntity.ok(goalService.toggleGoalCompleted(id, user));
    }

    @Operation(summary = "Excluir meta", description = "Remove uma meta do usuário autenticado e desvincula eventuais tarefas associadas.")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Meta excluída com sucesso"),
            @ApiResponse(responseCode = "401", description = "Não autenticado ou token inválido/expirado", content = @Content),
            @ApiResponse(responseCode = "404", description = "Meta não encontrada ou pertencente a outro usuário", content = @Content)
    })
    @DeleteMapping("/{id}") // Define o endpoint DELETE /api/goals/{id} - exclui meta do usuário autenticado
    public ResponseEntity<Void> delete(
            @Parameter(description = "ID da meta", example = "1") @PathVariable Long id,
            @AuthenticationPrincipal User user
    ) {
        goalService.deleteGoal(id, user);
        return ResponseEntity.noContent().build();
    }
}
