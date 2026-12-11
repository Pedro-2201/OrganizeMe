package com.pedro_2201.organizeme_api.goal.service;

import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.common.exception.GoalNotFoundException;
import com.pedro_2201.organizeme_api.goal.dto.GoalRequestDTO;
import com.pedro_2201.organizeme_api.goal.dto.GoalResponseDTO;
import com.pedro_2201.organizeme_api.goal.model.Goal;
import com.pedro_2201.organizeme_api.goal.repository.GoalRepository;
import com.pedro_2201.organizeme_api.task.model.Task;
import com.pedro_2201.organizeme_api.task.repository.TaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GoalServiceTest {

    @Mock
    private GoalRepository goalRepository;

    @Mock
    private TaskRepository taskRepository;

    @InjectMocks
    private GoalService goalService;

    private User user;

    @BeforeEach
    void setUp() {
        user = User.builder()
                .id(1L)
                .name("Maria Silva")
                .email("maria@email.com")
                .password("$2a$10$hash")
                .build();
    }

    @Test
    @DisplayName("Deve retornar todas as metas do usuário convertidas em GoalResponseDTO")
    void shouldReturnAllGoalsForUser() {
        // Arrange
        LocalDateTime now = LocalDateTime.of(2026, 12, 1, 10, 30);
        Goal goal1 = Goal.builder()
                .id(10L)
                .title("Dominar Spring Boot")
                .description("Finalizar testes e deploy")
                .targetDate(LocalDate.of(2026, 12, 31))
                .completed(false)
                .user(user)
                .createdAt(now)
                .updatedAt(now)
                .build();
        Goal goal2 = Goal.builder()
                .id(11L)
                .title("Aprender Docker")
                .description(null)
                .targetDate(null)
                .completed(true)
                .user(user)
                .createdAt(now.plusDays(1))
                .updatedAt(now.plusDays(2))
                .build();

        when(goalRepository.findByUser(user)).thenReturn(List.of(goal1, goal2));

        // Act
        List<GoalResponseDTO> result = goalService.getAllGoals(user);

        // Assert
        assertThat(result).hasSize(2);
        assertThat(result.get(0)).isEqualTo(new GoalResponseDTO(
                10L,
                "Dominar Spring Boot",
                "Finalizar testes e deploy",
                LocalDate.of(2026, 12, 31),
                false,
                now,
                now
        ));
        assertThat(result.get(1)).isEqualTo(new GoalResponseDTO(
                11L,
                "Aprender Docker",
                null,
                null,
                true,
                now.plusDays(1),
                now.plusDays(2)
        ));
        verify(goalRepository).findByUser(user);
    }

    @Test
    @DisplayName("Deve retornar lista vazia quando o usuário não possuir metas")
    void shouldReturnEmptyListWhenUserHasNoGoals() {
        // Arrange
        when(goalRepository.findByUser(user)).thenReturn(List.of());

        // Act
        List<GoalResponseDTO> result = goalService.getAllGoals(user);

        // Assert
        assertThat(result).isEmpty();
        verify(goalRepository).findByUser(user);
    }

    @Test
    @DisplayName("Deve retornar entidade Goal quando encontrada para o usuário")
    void shouldReturnGoalEntityByIdWhenFoundForUser() {
        // Arrange
        Goal goal = Goal.builder()
                .id(10L)
                .title("Dominar Spring Boot")
                .user(user)
                .build();
        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(goal));

        // Act
        Goal result = goalService.getGoalEntityById(10L, user);

        // Assert
        assertThat(result).isSameAs(goal);
        verify(goalRepository).findByIdAndUser(10L, user);
    }

    @Test
    @DisplayName("Deve lançar GoalNotFoundException ao buscar entidade de meta inexistente ou de outro usuário")
    void shouldThrowGoalNotFoundExceptionWhenGoalEntityNotFound() {
        // Arrange
        when(goalRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> goalService.getGoalEntityById(99L, user))
                .isInstanceOf(GoalNotFoundException.class)
                .hasMessage("Meta não encontrada com o ID: 99");
    }

    @Test
    @DisplayName("Deve retornar GoalResponseDTO quando a meta for encontrada para o usuário")
    void shouldReturnGoalByIdWhenFoundForUser() {
        // Arrange
        LocalDateTime now = LocalDateTime.of(2026, 12, 5, 14, 0);
        Goal goal = Goal.builder()
                .id(10L)
                .title("Dominar Spring Boot")
                .description("Descrição da meta")
                .targetDate(LocalDate.of(2026, 12, 31))
                .completed(false)
                .user(user)
                .createdAt(now)
                .updatedAt(now)
                .build();
        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(goal));

        // Act
        GoalResponseDTO result = goalService.getGoalById(10L, user);

        // Assert
        assertThat(result).isEqualTo(new GoalResponseDTO(
                10L,
                "Dominar Spring Boot",
                "Descrição da meta",
                LocalDate.of(2026, 12, 31),
                false,
                now,
                now
        ));
    }

    @Test
    @DisplayName("Deve lançar GoalNotFoundException ao buscar DTO de meta inexistente ou de outro usuário")
    void shouldThrowGoalNotFoundExceptionWhenGoalDtoNotFound() {
        // Arrange
        when(goalRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> goalService.getGoalById(99L, user))
                .isInstanceOf(GoalNotFoundException.class)
                .hasMessage("Meta não encontrada com o ID: 99");
    }

    @Test
    @DisplayName("Deve criar meta completa com completed true e associada ao usuário")
    void shouldCreateGoalWithCompletedTrue() {
        // Arrange
        LocalDate targetDate = LocalDate.of(2026, 12, 31);
        GoalRequestDTO request = new GoalRequestDTO(
                "Dominar Spring Boot",
                "Concluir testes unitários",
                targetDate,
                true
        );

        when(goalRepository.saveAndFlush(any(Goal.class))).thenAnswer(invocation -> {
            Goal goalToSave = invocation.getArgument(0);
            goalToSave.setId(15L);
            return goalToSave;
        });

        // Act
        GoalResponseDTO result = goalService.createGoal(request, user);

        // Assert
        ArgumentCaptor<Goal> goalCaptor = ArgumentCaptor.forClass(Goal.class);
        verify(goalRepository).saveAndFlush(goalCaptor.capture());
        Goal capturedGoal = goalCaptor.getValue();

        assertThat(capturedGoal.getTitle()).isEqualTo("Dominar Spring Boot");
        assertThat(capturedGoal.getDescription()).isEqualTo("Concluir testes unitários");
        assertThat(capturedGoal.getTargetDate()).isEqualTo(targetDate);
        assertThat(capturedGoal.isCompleted()).isTrue();
        assertThat(capturedGoal.getUser()).isSameAs(user);

        assertThat(result.id()).isEqualTo(15L);
        assertThat(result.title()).isEqualTo("Dominar Spring Boot");
        assertThat(result.description()).isEqualTo("Concluir testes unitários");
        assertThat(result.targetDate()).isEqualTo(targetDate);
        assertThat(result.completed()).isTrue();
    }

    @Test
    @DisplayName("Deve criar meta com completed false por padrão quando completed for null")
    void shouldCreateGoalWithCompletedFalseWhenNull() {
        // Arrange
        GoalRequestDTO request = new GoalRequestDTO("Nova Meta", null, null, null);
        when(goalRepository.saveAndFlush(any(Goal.class))).thenAnswer(invocation -> {
            Goal goalToSave = invocation.getArgument(0);
            goalToSave.setId(16L);
            return goalToSave;
        });

        // Act
        GoalResponseDTO result = goalService.createGoal(request, user);

        // Assert
        ArgumentCaptor<Goal> goalCaptor = ArgumentCaptor.forClass(Goal.class);
        verify(goalRepository).saveAndFlush(goalCaptor.capture());
        Goal capturedGoal = goalCaptor.getValue();

        assertThat(capturedGoal.isCompleted()).isFalse();
        assertThat(capturedGoal.getUser()).isSameAs(user);
        assertThat(result.completed()).isFalse();
    }

    @Test
    @DisplayName("Deve atualizar todos os campos de uma meta existente do usuário")
    void shouldUpdateGoalSuccessfully() {
        // Arrange
        Goal existingGoal = Goal.builder()
                .id(10L)
                .title("Título antigo")
                .description("Descrição antiga")
                .targetDate(LocalDate.of(2026, 11, 30))
                .completed(false)
                .user(user)
                .build();
        LocalDate newDate = LocalDate.of(2026, 12, 31);
        GoalRequestDTO request = new GoalRequestDTO(
                "Título atualizado",
                "Descrição atualizada",
                newDate,
                true
        );

        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existingGoal));
        when(goalRepository.saveAndFlush(existingGoal)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        GoalResponseDTO result = goalService.updateGoal(10L, request, user);

        // Assert
        assertThat(existingGoal.getTitle()).isEqualTo("Título atualizado");
        assertThat(existingGoal.getDescription()).isEqualTo("Descrição atualizada");
        assertThat(existingGoal.getTargetDate()).isEqualTo(newDate);
        assertThat(existingGoal.isCompleted()).isTrue();

        verify(goalRepository).saveAndFlush(existingGoal);
        assertThat(result.id()).isEqualTo(10L);
        assertThat(result.title()).isEqualTo("Título atualizado");
        assertThat(result.description()).isEqualTo("Descrição atualizada");
        assertThat(result.targetDate()).isEqualTo(newDate);
        assertThat(result.completed()).isTrue();
    }

    @Test
    @DisplayName("Deve redefinir completed para false quando updateGoal receber completed null")
    void shouldResetCompletedToFalseWhenUpdateGoalReceivesNull() {
        // Arrange
        Goal existingGoal = Goal.builder()
                .id(10L)
                .title("Meta concluída")
                .completed(true)
                .user(user)
                .build();
        GoalRequestDTO request = new GoalRequestDTO("Meta reaberta", null, null, null);

        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existingGoal));
        when(goalRepository.saveAndFlush(existingGoal)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        GoalResponseDTO result = goalService.updateGoal(10L, request, user);

        // Assert
        assertThat(existingGoal.isCompleted()).isFalse();
        assertThat(result.completed()).isFalse();
        verify(goalRepository).saveAndFlush(existingGoal);
    }

    @Test
    @DisplayName("Deve lançar GoalNotFoundException ao tentar atualizar meta inexistente ou de outro usuário")
    void shouldThrowGoalNotFoundExceptionWhenUpdatingNonExistentGoal() {
        // Arrange
        GoalRequestDTO request = new GoalRequestDTO("Meta", null, null, false);
        when(goalRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> goalService.updateGoal(99L, request, user))
                .isInstanceOf(GoalNotFoundException.class)
                .hasMessage("Meta não encontrada com o ID: 99");

        verify(goalRepository, never()).saveAndFlush(any(Goal.class));
    }

    @Test
    @DisplayName("Deve alternar status da meta de false para true")
    void shouldToggleGoalCompletedFromFalseToTrue() {
        // Arrange
        Goal existingGoal = Goal.builder()
                .id(10L)
                .title("Meta pendente")
                .completed(false)
                .user(user)
                .build();
        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existingGoal));
        when(goalRepository.saveAndFlush(existingGoal)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        GoalResponseDTO result = goalService.toggleGoalCompleted(10L, user);

        // Assert
        assertThat(existingGoal.isCompleted()).isTrue();
        assertThat(result.completed()).isTrue();
        verify(goalRepository).saveAndFlush(existingGoal);
    }

    @Test
    @DisplayName("Deve alternar status da meta de true para false")
    void shouldToggleGoalCompletedFromTrueToFalse() {
        // Arrange
        Goal existingGoal = Goal.builder()
                .id(10L)
                .title("Meta concluída")
                .completed(true)
                .user(user)
                .build();
        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existingGoal));
        when(goalRepository.saveAndFlush(existingGoal)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        GoalResponseDTO result = goalService.toggleGoalCompleted(10L, user);

        // Assert
        assertThat(existingGoal.isCompleted()).isFalse();
        assertThat(result.completed()).isFalse();
        verify(goalRepository).saveAndFlush(existingGoal);
    }

    @Test
    @DisplayName("Deve lançar GoalNotFoundException ao alternar status de meta inexistente ou de outro usuário")
    void shouldThrowGoalNotFoundExceptionWhenTogglingNonExistentGoal() {
        // Arrange
        when(goalRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> goalService.toggleGoalCompleted(99L, user))
                .isInstanceOf(GoalNotFoundException.class)
                .hasMessage("Meta não encontrada com o ID: 99");

        verify(goalRepository, never()).saveAndFlush(any(Goal.class));
    }

    @Test
    @DisplayName("Deve desvincular e salvar tarefas associadas antes de excluir a meta")
    void shouldUnlinkTasksBeforeDeletingGoal() {
        // Arrange
        Goal existingGoal = Goal.builder()
                .id(10L)
                .title("Meta com tarefas")
                .user(user)
                .build();
        Task task1 = Task.builder().id(1L).title("Tarefa 1").user(user).goal(existingGoal).build();
        Task task2 = Task.builder().id(2L).title("Tarefa 2").user(user).goal(existingGoal).build();
        List<Task> linkedTasks = List.of(task1, task2);

        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existingGoal));
        when(taskRepository.findByGoal(existingGoal)).thenReturn(linkedTasks);

        // Act
        goalService.deleteGoal(10L, user);

        // Assert
        assertThat(task1.getGoal()).isNull();
        assertThat(task2.getGoal()).isNull();

        InOrder inOrder = inOrder(goalRepository, taskRepository);
        inOrder.verify(goalRepository).findByIdAndUser(10L, user);
        inOrder.verify(taskRepository).findByGoal(existingGoal);
        inOrder.verify(taskRepository).saveAll(linkedTasks);
        inOrder.verify(goalRepository).delete(existingGoal);
    }

    @Test
    @DisplayName("Deve excluir meta mesmo quando não houver tarefas vinculadas")
    void shouldDeleteGoalWhenNoLinkedTasksExist() {
        // Arrange
        Goal existingGoal = Goal.builder()
                .id(10L)
                .title("Meta sem tarefas")
                .user(user)
                .build();
        when(goalRepository.findByIdAndUser(10L, user)).thenReturn(Optional.of(existingGoal));
        when(taskRepository.findByGoal(existingGoal)).thenReturn(List.of());

        // Act
        goalService.deleteGoal(10L, user);

        // Assert
        verify(taskRepository).saveAll(List.of());
        verify(goalRepository).delete(existingGoal);
    }

    @Test
    @DisplayName("Deve lançar GoalNotFoundException ao tentar excluir meta inexistente ou de outro usuário")
    void shouldThrowGoalNotFoundExceptionWhenDeletingNonExistentGoal() {
        // Arrange
        when(goalRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> goalService.deleteGoal(99L, user))
                .isInstanceOf(GoalNotFoundException.class)
                .hasMessage("Meta não encontrada com o ID: 99");

        verifyNoInteractions(taskRepository);
        verify(goalRepository, never()).delete(any(Goal.class));
    }
}
