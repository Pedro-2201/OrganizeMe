package com.pedro_2201.organizeme_api.auth.service;

import com.pedro_2201.organizeme_api.auth.dto.LoginRequestDTO;
import com.pedro_2201.organizeme_api.auth.dto.RegisterRequestDTO;
import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.auth.repository.UserRepository;
import com.pedro_2201.organizeme_api.common.exception.EmailAlreadyExistsException;
import com.pedro_2201.organizeme_api.common.exception.InvalidRefreshTokenException;
import com.pedro_2201.organizeme_api.common.exception.UserNotFoundException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private RefreshTokenService refreshTokenService;

    @Mock
    private AuthenticationManager authenticationManager;

    @InjectMocks
    private AuthService authService;

    @Test
    @DisplayName("Deve cadastrar usuário com senha criptografada e retornar Access Token e Refresh Token")
    void shouldRegisterUserSuccessfully() {
        // Arrange
        RegisterRequestDTO request = new RegisterRequestDTO("Maria Silva", "maria@email.com", "Senha@123");
        when(userRepository.findByEmail("maria@email.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode("Senha@123")).thenReturn("$2a$10$encodedPassword");
        when(jwtService.generateToken(any(User.class))).thenReturn("jwt-token-register");
        when(refreshTokenService.createToken(any(User.class))).thenReturn("refresh-token-register");

        // Act
        AuthService.AuthSession session = authService.register(request);

        // Assert
        assertThat(session.authResponse().token()).isEqualTo("jwt-token-register");
        assertThat(session.authResponse().name()).isEqualTo("Maria Silva");
        assertThat(session.authResponse().email()).isEqualTo("maria@email.com");
        assertThat(session.refreshToken()).isEqualTo("refresh-token-register");

        ArgumentCaptor<User> userCaptor = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(userCaptor.capture());
        User savedUser = userCaptor.getValue();

        assertThat(savedUser.getName()).isEqualTo("Maria Silva");
        assertThat(savedUser.getEmail()).isEqualTo("maria@email.com");
        assertThat(savedUser.getPassword())
                .isEqualTo("$2a$10$encodedPassword")
                .isNotEqualTo("Senha@123");

        verify(jwtService).generateToken(savedUser);
        verify(refreshTokenService).createToken(savedUser);
    }

    @Test
    @DisplayName("Deve lançar EmailAlreadyExistsException ao tentar cadastrar e-mail já existente")
    void shouldThrowExceptionWhenEmailAlreadyExists() {
        // Arrange
        RegisterRequestDTO request = new RegisterRequestDTO("Maria Silva", "maria@email.com", "Senha@123");
        User existingUser = User.builder()
                .id(1L)
                .name("Maria Antiga")
                .email("maria@email.com")
                .password("$2a$10$hash")
                .build();
        when(userRepository.findByEmail("maria@email.com")).thenReturn(Optional.of(existingUser));

        // Act & Assert
        assertThatThrownBy(() -> authService.register(request))
                .isInstanceOf(EmailAlreadyExistsException.class)
                .hasMessage("Email já cadastrado.");

        verify(userRepository, never()).save(any(User.class));
        verifyNoInteractions(passwordEncoder, jwtService, refreshTokenService);
    }

    @Test
    @DisplayName("Deve autenticar usuário com credenciais válidas e retornar Access Token e Refresh Token")
    void shouldLoginUserSuccessfully() {
        // Arrange
        LoginRequestDTO request = new LoginRequestDTO("maria@email.com", "Senha@123");
        User user = User.builder()
                .id(1L)
                .name("Maria Silva")
                .email("maria@email.com")
                .password("$2a$10$encodedPassword")
                .build();

        when(userRepository.findByEmail("maria@email.com")).thenReturn(Optional.of(user));
        when(jwtService.generateToken(user)).thenReturn("jwt-token-login");
        when(refreshTokenService.createToken(user)).thenReturn("refresh-token-login");

        // Act
        AuthService.AuthSession session = authService.login(request);

        // Assert
        assertThat(session.authResponse().token()).isEqualTo("jwt-token-login");
        assertThat(session.authResponse().name()).isEqualTo("Maria Silva");
        assertThat(session.authResponse().email()).isEqualTo("maria@email.com");
        assertThat(session.refreshToken()).isEqualTo("refresh-token-login");

        ArgumentCaptor<UsernamePasswordAuthenticationToken> authCaptor =
                ArgumentCaptor.forClass(UsernamePasswordAuthenticationToken.class);
        verify(authenticationManager).authenticate(authCaptor.capture());
        UsernamePasswordAuthenticationToken authToken = authCaptor.getValue();

        assertThat(authToken.getPrincipal()).isEqualTo("maria@email.com");
        assertThat(authToken.getCredentials()).isEqualTo("Senha@123");
        verify(refreshTokenService).createToken(user);
    }

    @Test
    @DisplayName("Deve propagar BadCredentialsException quando credenciais forem inválidas")
    void shouldPropagateBadCredentialsExceptionWhenAuthenticationFails() {
        // Arrange
        LoginRequestDTO request = new LoginRequestDTO("maria@email.com", "SenhaErrada");
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Credenciais inválidas"));

        // Act & Assert
        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(BadCredentialsException.class)
                .hasMessage("Credenciais inválidas");

        verifyNoInteractions(userRepository, jwtService, refreshTokenService);
    }

    @Test
    @DisplayName("Deve lançar UserNotFoundException quando usuário não for encontrado após autenticação")
    void shouldThrowUserNotFoundExceptionWhenUserNotFoundAfterAuthentication() {
        // Arrange
        LoginRequestDTO request = new LoginRequestDTO("maria@email.com", "Senha@123");
        when(userRepository.findByEmail("maria@email.com")).thenReturn(Optional.empty());

        // Act & Assert
        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(UserNotFoundException.class)
                .hasMessage("Usuário não encontrado.");

        verify(authenticationManager).authenticate(any(UsernamePasswordAuthenticationToken.class));
        verifyNoInteractions(jwtService, refreshTokenService);
    }

    @Test
    @DisplayName("Deve rotacionar refresh token e emitir novo par Access Token + Refresh Token")
    void shouldRefreshSessionSuccessfully() {
        // Arrange
        User user = User.builder()
                .id(1L)
                .name("Maria Silva")
                .email("maria@email.com")
                .password("$2a$10$hash")
                .build();
        when(refreshTokenService.rotateToken("old-refresh"))
                .thenReturn(new RefreshTokenService.RotationResult(user, "new-refresh"));
        when(jwtService.generateToken(user)).thenReturn("new-access-jwt");

        // Act
        AuthService.AuthSession session = authService.refresh("old-refresh");

        // Assert
        assertThat(session.authResponse().token()).isEqualTo("new-access-jwt");
        assertThat(session.authResponse().name()).isEqualTo("Maria Silva");
        assertThat(session.authResponse().email()).isEqualTo("maria@email.com");
        assertThat(session.refreshToken()).isEqualTo("new-refresh");
    }

    @Test
    @DisplayName("Deve propagar InvalidRefreshTokenException ao falhar renovação de sessão")
    void shouldPropagateInvalidRefreshTokenException() {
        // Arrange
        when(refreshTokenService.rotateToken("invalid-refresh"))
                .thenThrow(new InvalidRefreshTokenException("Sessão expirada. Faça login novamente."));

        // Act & Assert
        assertThatThrownBy(() -> authService.refresh("invalid-refresh"))
                .isInstanceOf(InvalidRefreshTokenException.class)
                .hasMessage("Sessão expirada. Faça login novamente.");

        verifyNoInteractions(jwtService);
    }

    @Test
    @DisplayName("Deve revogar o refresh token ao realizar logout")
    void shouldRevokeRefreshTokenOnLogout() {
        // Act
        authService.logout("active-refresh");

        // Assert
        verify(refreshTokenService).revokeToken("active-refresh");
    }
}
