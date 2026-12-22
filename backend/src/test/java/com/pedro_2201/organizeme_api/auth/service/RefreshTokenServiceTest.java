package com.pedro_2201.organizeme_api.auth.service;

import com.pedro_2201.organizeme_api.auth.model.RefreshToken;
import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.auth.repository.RefreshTokenRepository;
import com.pedro_2201.organizeme_api.common.exception.InvalidRefreshTokenException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    private static final long REFRESH_EXPIRATION_MS = 604_800_000L; // 7 dias

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    private RefreshTokenService refreshTokenService;
    private User user;

    @BeforeEach
    void setUp() {
        refreshTokenService = new RefreshTokenService(refreshTokenRepository, REFRESH_EXPIRATION_MS);
        user = User.builder()
                .id(1L)
                .name("Maria Silva")
                .email("maria@email.com")
                .password("$2a$10$hash")
                .build();
    }

    @Test
    @DisplayName("Deve converter o tempo de expiração do refresh token de ms para segundos")
    void shouldReturnRefreshExpirationInSeconds() {
        assertThat(refreshTokenService.getRefreshExpirationSeconds()).isEqualTo(604_800L);
    }

    @Test
    @DisplayName("Deve criar refresh token persistindo apenas hash SHA-256 e familyId")
    void shouldCreateTokenStoringOnlySha256Hash() {
        String rawToken = refreshTokenService.createToken(user);

        assertThat(rawToken).isNotBlank();

        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository).save(captor.capture());
        RefreshToken saved = captor.getValue();

        assertThat(saved.getTokenHash())
                .hasSize(64)
                .isNotEqualTo(rawToken)
                .isEqualTo(refreshTokenService.hashToken(rawToken));
        assertThat(saved.getFamilyId()).isNotBlank();
        assertThat(saved.getUser()).isSameAs(user);
        assertThat(saved.isRevoked()).isFalse();
        assertThat(saved.getExpiresAt()).isAfter(Instant.now());
    }

    @Test
    @DisplayName("Deve rotacionar refresh token válido revogando o anterior e preservando a família")
    void shouldRotateValidTokenPreservingFamilyId() {
        String oldRawToken = "old-opaque-refresh-token";
        String oldHash = refreshTokenService.hashToken(oldRawToken);
        RefreshToken existing = RefreshToken.builder()
                .id(10L)
                .tokenHash(oldHash)
                .familyId("family-123")
                .user(user)
                .expiresAt(Instant.now().plusSeconds(3600))
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHash(oldHash)).thenReturn(Optional.of(existing));

        RefreshTokenService.RotationResult result = refreshTokenService.rotateToken(oldRawToken);

        assertThat(result.user()).isSameAs(user);
        assertThat(result.refreshToken()).isNotBlank().isNotEqualTo(oldRawToken);
        assertThat(existing.isRevoked()).isTrue();

        ArgumentCaptor<RefreshToken> captor = ArgumentCaptor.forClass(RefreshToken.class);
        verify(refreshTokenRepository, times(2)).save(captor.capture());
        List<RefreshToken> savedTokens = captor.getAllValues();

        assertThat(savedTokens.get(0)).isSameAs(existing);
        assertThat(savedTokens.get(0).isRevoked()).isTrue();

        RefreshToken newToken = savedTokens.get(1);
        assertThat(newToken.getFamilyId()).isEqualTo("family-123");
        assertThat(newToken.getTokenHash()).isEqualTo(refreshTokenService.hashToken(result.refreshToken()));
        assertThat(newToken.isRevoked()).isFalse();
        assertThat(newToken.getUser()).isSameAs(user);
    }

    @Test
    @DisplayName("Deve lançar InvalidRefreshTokenException para token nulo ou em branco")
    void shouldThrowWhenTokenIsNullOrBlank() {
        assertThatThrownBy(() -> refreshTokenService.rotateToken(null))
                .isInstanceOf(InvalidRefreshTokenException.class)
                .hasMessage("Sessão expirada ou inválida. Faça login novamente.");

        assertThatThrownBy(() -> refreshTokenService.rotateToken("   "))
                .isInstanceOf(InvalidRefreshTokenException.class);

        verifyNoInteractions(refreshTokenRepository);
    }

    @Test
    @DisplayName("Deve lançar InvalidRefreshTokenException quando token não for encontrado no banco")
    void shouldThrowWhenTokenIsNotFound() {
        String rawToken = "missing-token";
        when(refreshTokenRepository.findByTokenHash(refreshTokenService.hashToken(rawToken)))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> refreshTokenService.rotateToken(rawToken))
                .isInstanceOf(InvalidRefreshTokenException.class);

        verify(refreshTokenRepository, never()).save(any(RefreshToken.class));
    }

    @Test
    @DisplayName("Deve revogar toda a família ao detectar reuso de token já revogado")
    void shouldRevokeEntireFamilyWhenReusedTokenIsDetected() {
        String reusedRawToken = "reused-token";
        String reusedHash = refreshTokenService.hashToken(reusedRawToken);
        RefreshToken revokedToken = RefreshToken.builder()
                .id(11L)
                .tokenHash(reusedHash)
                .familyId("family-compromised")
                .user(user)
                .expiresAt(Instant.now().plusSeconds(3600))
                .revoked(true)
                .build();

        when(refreshTokenRepository.findByTokenHash(reusedHash)).thenReturn(Optional.of(revokedToken));

        assertThatThrownBy(() -> refreshTokenService.rotateToken(reusedRawToken))
                .isInstanceOf(InvalidRefreshTokenException.class)
                .hasMessage("Sessão revogada por segurança. Faça login novamente.");

        verify(refreshTokenRepository).revokeAllByFamilyId("family-compromised");
        verify(refreshTokenRepository, never()).save(any(RefreshToken.class));
    }

    @Test
    @DisplayName("Deve revogar e lançar InvalidRefreshTokenException quando token estiver expirado")
    void shouldRevokeAndThrowWhenTokenIsExpired() {
        String expiredRawToken = "expired-token";
        String expiredHash = refreshTokenService.hashToken(expiredRawToken);
        RefreshToken expiredToken = RefreshToken.builder()
                .id(12L)
                .tokenHash(expiredHash)
                .familyId("family-expired")
                .user(user)
                .expiresAt(Instant.now().minusSeconds(60))
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHash(expiredHash)).thenReturn(Optional.of(expiredToken));

        assertThatThrownBy(() -> refreshTokenService.rotateToken(expiredRawToken))
                .isInstanceOf(InvalidRefreshTokenException.class)
                .hasMessage("Sessão expirada. Faça login novamente.");

        assertThat(expiredToken.isRevoked()).isTrue();
        verify(refreshTokenRepository).save(expiredToken);
    }

    @Test
    @DisplayName("Deve revogar a família do token no logout e ignorar token nulo/ausente")
    void shouldRevokeTokenFamilyAndBeIdempotentForNullOrMissing() {
        String rawToken = "active-logout-token";
        String hash = refreshTokenService.hashToken(rawToken);
        RefreshToken activeToken = RefreshToken.builder()
                .id(13L)
                .tokenHash(hash)
                .familyId("family-logout")
                .user(user)
                .expiresAt(Instant.now().plusSeconds(3600))
                .revoked(false)
                .build();

        when(refreshTokenRepository.findByTokenHash(hash)).thenReturn(Optional.of(activeToken));

        refreshTokenService.revokeToken(rawToken);
        refreshTokenService.revokeToken(null);
        refreshTokenService.revokeToken(" ");

        verify(refreshTokenRepository).revokeAllByFamilyId("family-logout");
    }

    @Test
    @DisplayName("Deve revogar todos os refresh tokens do usuário")
    void shouldRevokeAllTokensForUser() {
        refreshTokenService.revokeAllForUser(user);

        verify(refreshTokenRepository).revokeAllByUser(user);
    }
}
