package com.pedro_2201.organizeme_api.auth.service;

import com.pedro_2201.organizeme_api.auth.model.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.security.SignatureException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Date;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

class JwtServiceTest {

    private static final String TEST_SECRET = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
    private static final String OTHER_SECRET = "ZmVkY2JhOTg3NjU0MzIxMGZlZGNiYTk4NzY1NDMyMTA=";
    private static final long EXPIRATION_MS = 86_400_000L;

    private JwtService jwtService;
    private User user;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(TEST_SECRET, EXPIRATION_MS);
        user = User.builder()
                .id(1L)
                .name("Maria Silva")
                .email("maria@email.com")
                .password("$2a$10$hash")
                .build();
    }

    @Test
    @DisplayName("Deve converter o tempo de expiração de milissegundos para segundos")
    void shouldReturnJwtExpirationInSeconds() {
        // Act
        long expirationSeconds = jwtService.getJwtExpirationSeconds();

        // Assert
        assertThat(expirationSeconds).isEqualTo(86_400L);
    }

    @Test
    @DisplayName("Deve gerar token JWT válido e extrair o e-mail do usuário como subject")
    void shouldGenerateTokenAndExtractUsername() {
        // Act
        String token = jwtService.generateToken(user);
        String username = jwtService.extractUsername(token);

        // Assert
        assertThat(token).isNotBlank();
        assertThat(token.split("\\.")).hasSize(3);
        assertThat(username).isEqualTo("maria@email.com");
    }

    @Test
    @DisplayName("Deve extrair claims de emissão e expiração coerentes com a validade configurada")
    void shouldExtractIssuedAtAndExpirationClaims() {
        // Arrange
        String token = jwtService.generateToken(user);

        // Act
        Date issuedAt = jwtService.extractClaim(token, Claims::getIssuedAt);
        Date expiration = jwtService.extractClaim(token, Claims::getExpiration);

        // Assert
        assertThat(issuedAt).isNotNull();
        assertThat(expiration).isAfter(issuedAt);
        assertThat(expiration.getTime() - issuedAt.getTime())
                .isCloseTo(EXPIRATION_MS, within(2_000L));
    }

    @Test
    @DisplayName("Deve validar positivamente token pertencente ao usuário informado")
    void shouldReturnTrueWhenTokenIsValidForUser() {
        // Arrange
        String token = jwtService.generateToken(user);

        // Act
        boolean valid = jwtService.isTokenValid(token, user);

        // Assert
        assertThat(valid).isTrue();
    }

    @Test
    @DisplayName("Deve retornar false quando o token pertencer a outro usuário")
    void shouldReturnFalseWhenTokenBelongsToAnotherUser() {
        // Arrange
        String token = jwtService.generateToken(user);
        User otherUser = User.builder()
                .id(2L)
                .name("Outro Usuário")
                .email("outro@email.com")
                .password("$2a$10$otherHash")
                .build();

        // Act
        boolean valid = jwtService.isTokenValid(token, otherUser);

        // Assert
        assertThat(valid).isFalse();
    }

    @Test
    @DisplayName("Deve lançar ExpiredJwtException quando o token estiver expirado")
    void shouldThrowExpiredJwtExceptionWhenTokenIsExpired() {
        // Arrange
        JwtService expiredJwtService = new JwtService(TEST_SECRET, -5_000L);
        String expiredToken = expiredJwtService.generateToken(user);

        // Act & Assert
        assertThatThrownBy(() -> jwtService.extractUsername(expiredToken))
                .isInstanceOf(ExpiredJwtException.class);
        assertThatThrownBy(() -> jwtService.isTokenValid(expiredToken, user))
                .isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    @DisplayName("Deve lançar SignatureException quando o token for assinado com outra chave secreta")
    void shouldThrowSignatureExceptionWhenTokenSignedWithDifferentSecret() {
        // Arrange
        JwtService otherKeyJwtService = new JwtService(OTHER_SECRET, EXPIRATION_MS);
        String tokenFromOtherKey = otherKeyJwtService.generateToken(user);

        // Act & Assert
        assertThatThrownBy(() -> jwtService.extractUsername(tokenFromOtherKey))
                .isInstanceOf(SignatureException.class);
    }

    @Test
    @DisplayName("Deve lançar MalformedJwtException quando o token for malformado")
    void shouldThrowMalformedJwtExceptionWhenTokenIsMalformed() {
        // Act & Assert
        assertThatThrownBy(() -> jwtService.extractUsername("token.invalido"))
                .isInstanceOf(MalformedJwtException.class);
    }
}
