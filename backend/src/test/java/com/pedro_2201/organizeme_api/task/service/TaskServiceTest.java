package com.pedro_2201.organizeme_api.task.service;

import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.common.exception.GoalNotFoundException;
import com.pedro_2201.organizeme_api.common.exception.TaskNotFoundException;
import com.pedro_2201.organizeme_api.goal.dto.GoalResponseDTO;
import com.pedro_2201.organizeme_api.goal.model.Goal;
import com.pedro_2201.organizeme_api.goal.service.GoalService;
import com.pedro_2201.organizeme_api.task.dto.TaskRequestDTO;
import com.pedro_2201.organizeme_api.task.dto.TaskResponseDTO;
import com.pedro_2201.organizeme_api.task.model.Priority;
import com.pedro_2201.organizeme_api.task.model.Task;
import com.pedro_2201.organizeme_api.task.repository.TaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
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
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TaskServiceTest {

    @Mock
    private TaskRepository taskRepository;

    @Mock
    private GoalService goalService;

    @InjectMocks
    private TaskService taskService;

    private User user;
    private Goal defaultGoal;

    @BeforeEach
    void setUp() {
        user = User.builder()
                .id(1L)
                .name("Maria Silva")
                .email("maria@email.com")
                .password("$2a$10$hash")
                .build();

        defaultGoal = Goal.builder()
                .id(10L)
                .title("Dominar Spring Boot")
                .description("Finalizar backend")
                .targetDate(LocalDate.of(2026, 12, 31))
                .completed(false)
                .user(user)
                .build();
    }

    @Test
    @DisplayName("Deve retornar todas as tarefas do usuário convertidas em TaskResponseDTO com e sem meta")
    void shouldReturnAllTasksForUser() {
        // Arrange
        LocalDateTime now = LocalDateTime.of(2026, 12, 10, 9, 0);
        Goal goalWithTimestamps = Goal.builder()
                .id(10L)
                .title("Dominar Spring Boot")
                .description("Finalizar backend")
                .targetDate(LocalDate.of(2026, 12, 31))
                .completed(false)
                .user(user)
                .createdAt(now)
                .updatedAt(now)
                .build();

        Task taskWithGoal = Task.builder()
                .id(1L)
                .title("Criar testes unitários")
                .description("Cobrir TaskService")
                .completed(false)
                .priority(Priority.HIGH)
                .estimatedMinutes(60)
                .spentMinutes(20)
                .user(user)
                .goal(goalWithTimestamps)
                .createdAt(now)
                .updatedAt(now)
                .build();

        Task taskWithoutGoal = Task.builder()
                .id(2L)
                .title("Revisar README")
                .description(null)
                .completed(true)
                .priority(Priority.LOW)
                .estimatedMinutes(15)
                .spentMinutes(15)
                .user(user)
                .goal(null)
                .createdAt(now.plusHours(1))
                .updatedAt(now.plusHours(2))
                .build();

        when(taskRepository.findByUser(user)).thenReturn(List.of(taskWithGoal, taskWithoutGoal));

        // Act
        List<TaskResponseDTO> result = taskService.getAllTasks(user);

        // Assert
        assertThat(result).hasSize(2);
        assertThat(result.get(0)).isEqualTo(new TaskResponseDTO(
                1L,
                "Criar testes unitários",
                "Cobrir TaskService",
                false,
                Priority.HIGH,
                60,
                20,
                GoalResponseDTO.fromEntity(goalWithTimestamps),
                now,
                now
        ));
        assertThat(result.get(1)).isEqualTo(new TaskResponseDTO(
                2L,
                "Revisar README",
                null,
                true,
                Priority.LOW,
                15,
                15,
                null,
                now.plusHours(1),
                now.plusHours(2)
        ));
        verify(taskRepository).findByUser(user);
    }

    @Test
    @DisplayName("Deve retornar lista vazia quando o usuário não possuir tarefas")
    void shouldReturnEmptyListWhenUserHasNoTasks() {
        // Arrange
        when(taskRepository.findByUser(user)).thenReturn(List.of());

        // Act
        List<TaskResponseDTO> result = taskService.getAllTasks(user);

        // Assert
        assertThat(result).isEmpty();
        verify(taskRepository).findByUser(user);
    }

    @Test
    @DisplayName("Deve retornar entidade Task quando encontrada para o usuário")
    void shouldReturnTaskEntityByIdWhenFoundForUser() {
        // Arrange
        Task task = Task.builder()
                .id(1L)
                .title("Estudar JUnit 5")
                .user(user)
                .build();
        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(task));

        // Act
        Task result = taskService.getTaskEntityById(1L, user);

        // Assert
        assertThat(result).isSameAs(task);
        verify(taskRepository).findByIdAndUser(1L, user);
    }

    @Test
    @DisplayName("Deve lançar TaskNotFoundException ao buscar entidade de tarefa inexistente ou de outro usuário")
    void shouldThrowTaskNotFoundExceptionWhenTaskEntityNotFound() {
        // Arrange
        when(taskRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> taskService.getTaskEntityById(99L, user))
                .isInstanceOf(TaskNotFoundException.class)
                .hasMessage("Tarefa não encontrada com o ID: 99");
    }

    @Test
    @DisplayName("Deve retornar TaskResponseDTO quando a tarefa for encontrada para o usuário")
    void shouldReturnTaskByIdWhenFoundForUser() {
        // Arrange
        LocalDateTime now = LocalDateTime.of(2026, 12, 10, 11, 30);
        Task task = Task.builder()
                .id(1L)
                .title("Estudar Mockito")
                .description("Praticar ArgumentCaptor")
                .completed(false)
                .priority(Priority.MEDIUM)
                .estimatedMinutes(45)
                .spentMinutes(10)
                .user(user)
                .goal(null)
                .createdAt(now)
                .updatedAt(now)
                .build();
        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(task));

        // Act
        TaskResponseDTO result = taskService.getTaskById(1L, user);

        // Assert
        assertThat(result).isEqualTo(new TaskResponseDTO(
                1L,
                "Estudar Mockito",
                "Praticar ArgumentCaptor",
                false,
                Priority.MEDIUM,
                45,
                10,
                null,
                now,
                now
        ));
    }

    @Test
    @DisplayName("Deve lançar TaskNotFoundException ao buscar DTO de tarefa inexistente ou de outro usuário")
    void shouldThrowTaskNotFoundExceptionWhenTaskDtoNotFound() {
        // Arrange
        when(taskRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> taskService.getTaskById(99L, user))
                .isInstanceOf(TaskNotFoundException.class)
                .hasMessage("Tarefa não encontrada com o ID: 99");
    }

    @Test
    @DisplayName("Deve criar tarefa sem meta aplicando valores padrão quando campos opcionais forem nulos")
    void shouldCreateTaskWithoutGoalApplyingDefaults() {
        // Arrange
        TaskRequestDTO request = new TaskRequestDTO(
                "Tarefa simples",
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );

        when(taskRepository.saveAndFlush(any(Task.class))).thenAnswer(invocation -> {
            Task taskToSave = invocation.getArgument(0);
            taskToSave.setId(50L);
            return taskToSave;
        });

        // Act
        TaskResponseDTO result = taskService.createTask(request, user);

        // Assert
        ArgumentCaptor<Task> taskCaptor = ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).saveAndFlush(taskCaptor.capture());
        Task capturedTask = taskCaptor.getValue();

        assertThat(capturedTask.getTitle()).isEqualTo("Tarefa simples");
        assertThat(capturedTask.getDescription()).isNull();
        assertThat(capturedTask.isCompleted()).isFalse();
        assertThat(capturedTask.getPriority()).isEqualTo(Priority.MEDIUM);
        assertThat(capturedTask.getEstimatedMinutes()).isEqualTo(0);
        assertThat(capturedTask.getSpentMinutes()).isEqualTo(0);
        assertThat(capturedTask.getGoal()).isNull();
        assertThat(capturedTask.getUser()).isSameAs(user);

        verifyNoInteractions(goalService);

        assertThat(result.id()).isEqualTo(50L);
        assertThat(result.completed()).isFalse();
        assertThat(result.priority()).isEqualTo(Priority.MEDIUM);
        assertThat(result.estimatedMinutes()).isEqualTo(0);
        assertThat(result.spentMinutes()).isEqualTo(0);
        assertThat(result.goal()).isNull();
    }

    @Test
    @DisplayName("Deve criar tarefa completa vinculada a uma meta via goalId")
    void shouldCreateTaskLinkedByGoalId() {
        // Arrange
        TaskRequestDTO request = new TaskRequestDTO(
                "Estudar Spring Security",
                "Revisar filtros JWT",
                true,
                Priority.HIGH,
                60,
                25,
                10L,
                null
        );

        when(goalService.getGoalEntityById(10L, user)).thenReturn(defaultGoal);
        when(taskRepository.saveAndFlush(any(Task.class))).thenAnswer(invocation -> {
            Task taskToSave = invocation.getArgument(0);
            taskToSave.setId(51L);
            return taskToSave;
        });

        // Act
        TaskResponseDTO result = taskService.createTask(request, user);

        // Assert
        ArgumentCaptor<Task> taskCaptor = ArgumentCaptor.forClass(Task.class);
        verify(taskRepository).saveAndFlush(taskCaptor.capture());
        Task capturedTask = taskCaptor.getValue();

        verify(goalService).getGoalEntityById(10L, user);
        assertThat(capturedTask.getTitle()).isEqualTo("Estudar Spring Security");
        assertThat(capturedTask.getDescription()).isEqualTo("Revisar filtros JWT");
        assertThat(capturedTask.isCompleted()).isTrue();
        assertThat(capturedTask.getPriority()).isEqualTo(Priority.HIGH);
        assertThat(capturedTask.getEstimatedMinutes()).isEqualTo(60);
        assertThat(capturedTask.getSpentMinutes()).isEqualTo(25);
        assertThat(capturedTask.getGoal()).isSameAs(defaultGoal);
        assertThat(capturedTask.getUser()).isSameAs(user);

        assertThat(result.id()).isEqualTo(51L);
        assertThat(result.priority()).isEqualTo(Priority.HIGH);
        assertThat(result.estimatedMinutes()).isEqualTo(60);
        assertThat(result.spentMinutes()).isEqualTo(25);
        assertThat(result.completed()).isTrue();
        assertThat(result.goal()).isEqualTo(GoalResponseDTO.fromEntity(defaultGoal));
    }

    @Test
    @DisplayName("Deve criar tarefa vinculada via GoalRefDTO quando goalId for nulo")
    void shouldCreateTaskLinkedByGoalRefDto() {
        // Arrange
        TaskRequestDTO request = new TaskRequestDTO(
                "Configurar Swagger",
                null,
                false,
                Priority.LOW,
                30,
                0,
                null,
                new TaskRequestDTO.GoalRefDTO(10L)
        );

        when(goalService.getGoalEntityById(10L, user)).thenReturn(defaultGoal);
        when(taskRepository.saveAndFlush(any(Task.class))).thenAnswer(invocation -> {
            Task taskToSave = invocation.getArgument(0);
            taskToSave.setId(52L);
            return taskToSave;
        });

        // Act
        TaskResponseDTO result = taskService.createTask(request, user);

        // Assert
        verify(goalService).getGoalEntityById(10L, user);
        assertThat(result.id()).isEqualTo(52L);
        assertThat(result.goal()).isEqualTo(GoalResponseDTO.fromEntity(defaultGoal));
    }

    @Test
    @DisplayName("Deve priorizar goalId sobre goal.id quando ambos forem informados na criação")
    void shouldPreferGoalIdOverGoalRefDtoWhenBothProvided() {
        // Arrange
        TaskRequestDTO request = new TaskRequestDTO(
                "Validar precedência",
                null,
                false,
                Priority.MEDIUM,
                20,
                0,
                10L,
                new TaskRequestDTO.GoalRefDTO(20L)
        );

        when(goalService.getGoalEntityById(10L, user)).thenReturn(defaultGoal);
        when(taskRepository.saveAndFlush(any(Task.class))).thenAnswer(invocation -> {
            Task taskToSave = invocation.getArgument(0);
            taskToSave.setId(53L);
            return taskToSave;
        });

        // Act
        TaskResponseDTO result = taskService.createTask(request, user);

        // Assert
        verify(goalService).getGoalEntityById(10L, user);
        verify(goalService, never()).getGoalEntityById(20L, user);
        assertThat(result.goal().id()).isEqualTo(10L);
    }

    @Test
    @DisplayName("Deve propagar GoalNotFoundException ao criar tarefa com meta inexistente ou de outro usuário")
    void shouldPropagateGoalNotFoundExceptionWhenCreatingTaskWithInvalidGoal() {
        // Arrange
        TaskRequestDTO request = new TaskRequestDTO(
                "Tarefa inválida",
                null,
                false,
                Priority.HIGH,
                30,
                0,
                99L,
                null
        );
        when(goalService.getGoalEntityById(99L, user)).thenThrow(new GoalNotFoundException(99L));

        // Act & Assert
        assertThatThrownBy(() -> taskService.createTask(request, user))
                .isInstanceOf(GoalNotFoundException.class)
                .hasMessage("Meta não encontrada com o ID: 99");

        verify(taskRepository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    @DisplayName("Deve atualizar todos os campos da tarefa e vincular nova meta")
    void shouldUpdateTaskAndLinkNewGoal() {
        // Arrange
        Goal newGoal = Goal.builder()
                .id(20L)
                .title("Nova Meta")
                .user(user)
                .build();

        Task existingTask = Task.builder()
                .id(1L)
                .title("Título antigo")
                .description("Descrição antiga")
                .completed(false)
                .priority(Priority.LOW)
                .estimatedMinutes(10)
                .spentMinutes(5)
                .user(user)
                .goal(defaultGoal)
                .build();

        TaskRequestDTO request = new TaskRequestDTO(
                "Título atualizado",
                "Descrição atualizada",
                true,
                Priority.HIGH,
                90,
                45,
                20L,
                null
        );

        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(existingTask));
        when(goalService.getGoalEntityById(20L, user)).thenReturn(newGoal);
        when(taskRepository.saveAndFlush(existingTask)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        TaskResponseDTO result = taskService.updateTask(1L, request, user);

        // Assert
        assertThat(existingTask.getTitle()).isEqualTo("Título atualizado");
        assertThat(existingTask.getDescription()).isEqualTo("Descrição atualizada");
        assertThat(existingTask.isCompleted()).isTrue();
        assertThat(existingTask.getPriority()).isEqualTo(Priority.HIGH);
        assertThat(existingTask.getEstimatedMinutes()).isEqualTo(90);
        assertThat(existingTask.getSpentMinutes()).isEqualTo(45);
        assertThat(existingTask.getGoal()).isSameAs(newGoal);

        verify(goalService).getGoalEntityById(20L, user);
        verify(taskRepository).saveAndFlush(existingTask);

        assertThat(result.title()).isEqualTo("Título atualizado");
        assertThat(result.completed()).isTrue();
        assertThat(result.priority()).isEqualTo(Priority.HIGH);
        assertThat(result.estimatedMinutes()).isEqualTo(90);
        assertThat(result.spentMinutes()).isEqualTo(45);
        assertThat(result.goal().id()).isEqualTo(20L);
    }

    @Test
    @DisplayName("Deve desvincular meta e aplicar defaults quando updateTask receber campos opcionais nulos")
    void shouldUnlinkGoalAndApplyDefaultsWhenUpdatingTaskWithNullOptionalFields() {
        // Arrange
        Task existingTask = Task.builder()
                .id(1L)
                .title("Tarefa antiga")
                .description("Com meta")
                .completed(true)
                .priority(Priority.HIGH)
                .estimatedMinutes(60)
                .spentMinutes(30)
                .user(user)
                .goal(defaultGoal)
                .build();

        TaskRequestDTO request = new TaskRequestDTO(
                "Tarefa sem meta",
                null,
                null,
                null,
                null,
                null,
                null,
                null
        );

        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(existingTask));
        when(taskRepository.saveAndFlush(existingTask)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        TaskResponseDTO result = taskService.updateTask(1L, request, user);

        // Assert
        assertThat(existingTask.getTitle()).isEqualTo("Tarefa sem meta");
        assertThat(existingTask.getDescription()).isNull();
        assertThat(existingTask.isCompleted()).isFalse();
        assertThat(existingTask.getPriority()).isEqualTo(Priority.MEDIUM);
        assertThat(existingTask.getEstimatedMinutes()).isEqualTo(0);
        assertThat(existingTask.getSpentMinutes()).isEqualTo(0);
        assertThat(existingTask.getGoal()).isNull();

        verifyNoInteractions(goalService);
        verify(taskRepository).saveAndFlush(existingTask);

        assertThat(result.completed()).isFalse();
        assertThat(result.priority()).isEqualTo(Priority.MEDIUM);
        assertThat(result.estimatedMinutes()).isEqualTo(0);
        assertThat(result.spentMinutes()).isEqualTo(0);
        assertThat(result.goal()).isNull();
    }

    @Test
    @DisplayName("Deve lançar TaskNotFoundException ao atualizar tarefa inexistente ou de outro usuário")
    void shouldThrowTaskNotFoundExceptionWhenUpdatingNonExistentTask() {
        // Arrange
        TaskRequestDTO request = new TaskRequestDTO("Tarefa", null, false, Priority.MEDIUM, 10, 0, 10L, null);
        when(taskRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> taskService.updateTask(99L, request, user))
                .isInstanceOf(TaskNotFoundException.class)
                .hasMessage("Tarefa não encontrada com o ID: 99");

        verifyNoInteractions(goalService);
        verify(taskRepository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    @DisplayName("Deve propagar GoalNotFoundException ao atualizar tarefa com meta inexistente ou de outro usuário")
    void shouldPropagateGoalNotFoundExceptionWhenUpdatingTaskWithInvalidGoal() {
        // Arrange
        Task existingTask = Task.builder()
                .id(1L)
                .title("Tarefa existente")
                .user(user)
                .build();
        TaskRequestDTO request = new TaskRequestDTO("Tarefa atualizada", null, false, Priority.HIGH, 20, 0, 99L, null);

        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(existingTask));
        when(goalService.getGoalEntityById(99L, user)).thenThrow(new GoalNotFoundException(99L));

        // Act & Assert
        assertThatThrownBy(() -> taskService.updateTask(1L, request, user))
                .isInstanceOf(GoalNotFoundException.class)
                .hasMessage("Meta não encontrada com o ID: 99");

        verify(taskRepository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    @DisplayName("Deve alternar status da tarefa de false para true")
    void shouldToggleTaskCompletedFromFalseToTrue() {
        // Arrange
        Task existingTask = Task.builder()
                .id(1L)
                .title("Tarefa pendente")
                .completed(false)
                .user(user)
                .build();
        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(existingTask));
        when(taskRepository.saveAndFlush(existingTask)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        TaskResponseDTO result = taskService.toggleTaskCompleted(1L, user);

        // Assert
        assertThat(existingTask.isCompleted()).isTrue();
        assertThat(result.completed()).isTrue();
        verify(taskRepository).saveAndFlush(existingTask);
    }

    @Test
    @DisplayName("Deve alternar status da tarefa de true para false")
    void shouldToggleTaskCompletedFromTrueToFalse() {
        // Arrange
        Task existingTask = Task.builder()
                .id(1L)
                .title("Tarefa concluída")
                .completed(true)
                .user(user)
                .build();
        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(existingTask));
        when(taskRepository.saveAndFlush(existingTask)).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        TaskResponseDTO result = taskService.toggleTaskCompleted(1L, user);

        // Assert
        assertThat(existingTask.isCompleted()).isFalse();
        assertThat(result.completed()).isFalse();
        verify(taskRepository).saveAndFlush(existingTask);
    }

    @Test
    @DisplayName("Deve lançar TaskNotFoundException ao alternar status de tarefa inexistente ou de outro usuário")
    void shouldThrowTaskNotFoundExceptionWhenTogglingNonExistentTask() {
        // Arrange
        when(taskRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> taskService.toggleTaskCompleted(99L, user))
                .isInstanceOf(TaskNotFoundException.class)
                .hasMessage("Tarefa não encontrada com o ID: 99");

        verify(taskRepository, never()).saveAndFlush(any(Task.class));
    }

    @Test
    @DisplayName("Deve excluir tarefa existente pertencente ao usuário")
    void shouldDeleteTaskSuccessfully() {
        // Arrange
        Task existingTask = Task.builder()
                .id(1L)
                .title("Tarefa para excluir")
                .user(user)
                .build();
        when(taskRepository.findByIdAndUser(1L, user)).thenReturn(Optional.of(existingTask));

        // Act
        taskService.deleteTask(1L, user);

        // Assert
        verify(taskRepository).delete(existingTask);
    }

    @Test
    @DisplayName("Deve lançar TaskNotFoundException ao tentar excluir tarefa inexistente ou de outro usuário")
    void shouldThrowTaskNotFoundExceptionWhenDeletingNonExistentTask() {
        // Arrange
        when(taskRepository.findByIdAndUser(99L, user)).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> taskService.deleteTask(99L, user))
                .isInstanceOf(TaskNotFoundException.class)
                .hasMessage("Tarefa não encontrada com o ID: 99");

        verify(taskRepository, never()).delete(any(Task.class));
    }
}
