package com.pedro_2201.organizeme_api.auth.service;

import com.pedro_2201.organizeme_api.auth.dto.AuthResponseDTO;
import com.pedro_2201.organizeme_api.auth.dto.LoginRequestDTO;
import com.pedro_2201.organizeme_api.auth.dto.RegisterRequestDTO;
import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.auth.repository.UserRepository;
import com.pedro_2201.organizeme_api.common.exception.EmailAlreadyExistsException;
import com.pedro_2201.organizeme_api.common.exception.InvalidRefreshTokenException;
import com.pedro_2201.organizeme_api.common.exception.UserNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service // Indica que a classe é um componente de serviço do Spring (contém as regras de negócio)
@RequiredArgsConstructor // Gera construtor com os campos 'final' para injeção de dependências
public class AuthService {

    private final UserRepository userRepository; // Injeta o repositório para operações de acesso a dados de usuários
    private final PasswordEncoder passwordEncoder; // Injeta o codificador BCrypt para hashear senhas
    private final JwtService jwtService; // Injeta o serviço responsável pela geração e validação de tokens JWT
    private final RefreshTokenService refreshTokenService; // Injeta o serviço responsável por criação, rotação e revogação de refresh tokens
    private final AuthenticationManager authenticationManager; // Injeta o gerenciador do Spring Security para autenticar credenciais

    /**
     * Resultado interno de autenticação contendo o DTO público (Access Token + dados do usuário)
     * e o Refresh Token opaco a ser gravado em cookie HttpOnly.
     */
    public record AuthSession(AuthResponseDTO authResponse, String refreshToken) {}

    // Registra um novo usuário no sistema e retorna o Access Token + Refresh Token
    @Transactional
    public AuthSession register(RegisterRequestDTO request) {
        // Valida se o email já está cadastrado no sistema
        if (userRepository.findByEmail(request.email()).isPresent()) {
            throw new EmailAlreadyExistsException();
        }

        // Constrói a nova entidade User com a senha devidamente criptografada
        User user = User.builder()
                .name(request.name())
                .email(request.email())
                .password(passwordEncoder.encode(request.password()))
                .build();

        userRepository.save(user); // Salva o novo usuário no banco de dados

        String accessToken = jwtService.generateToken(user);
        String refreshToken = refreshTokenService.createToken(user);
        return new AuthSession(new AuthResponseDTO(accessToken, user.getName(), user.getEmail()), refreshToken);
    }

    // Autentica o usuário pelas credenciais e retorna o Access Token + Refresh Token
    @Transactional
    public AuthSession login(LoginRequestDTO request) {
        // Aciona o AuthenticationManager para validar o email e a senha informados
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email(), request.password())
        );

        // Busca os dados do usuário autenticado no banco de dados
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(UserNotFoundException::new);

        String accessToken = jwtService.generateToken(user);
        String refreshToken = refreshTokenService.createToken(user);
        return new AuthSession(new AuthResponseDTO(accessToken, user.getName(), user.getEmail()), refreshToken);
    }

    // Rotaciona o Refresh Token e emite um novo par Access Token + Refresh Token
    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    public AuthSession refresh(String rawRefreshToken) {
        RefreshTokenService.RotationResult result = refreshTokenService.rotateToken(rawRefreshToken);
        User user = result.user();
        String accessToken = jwtService.generateToken(user);
        return new AuthSession(new AuthResponseDTO(accessToken, user.getName(), user.getEmail()), result.refreshToken());
    }

    // Revoga a família do Refresh Token no banco ao encerrar a sessão
    @Transactional
    public void logout(String rawRefreshToken) {
        refreshTokenService.revokeToken(rawRefreshToken);
    }
}
