package com.pedro_2201.organizeme_api.auth.service;

import com.pedro_2201.organizeme_api.auth.model.RefreshToken;
import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.auth.repository.RefreshTokenRepository;
import com.pedro_2201.organizeme_api.common.exception.InvalidRefreshTokenException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Gerencia criação, rotação, detecção de reuso e revogação de Refresh Tokens.
 * Apenas o hash SHA-256 é armazenado no banco de dados.
 */
@Service
public class RefreshTokenService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final int TOKEN_BYTE_LENGTH = 32;

    private final RefreshTokenRepository refreshTokenRepository;
    private final long refreshExpirationMs;

    public RefreshTokenService(
            RefreshTokenRepository refreshTokenRepository,
            @Value("${jwt.refresh-expiration}") long refreshExpirationMs
    ) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    public record RotationResult(User user, String refreshToken) {}

    public long getRefreshExpirationSeconds() {
        return refreshExpirationMs / 1000;
    }

    @Transactional
    public String createToken(User user) {
        String familyId = UUID.randomUUID().toString();
        return persistNewToken(user, familyId);
    }

    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    public RotationResult rotateToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new InvalidRefreshTokenException();
        }

        RefreshToken existing = refreshTokenRepository.findByTokenHash(hashToken(rawToken))
                .orElseThrow(InvalidRefreshTokenException::new);

        // Se um token já revogado for reutilizado, revoga toda a família por segurança
        if (existing.isRevoked()) {
            refreshTokenRepository.revokeAllByFamilyId(existing.getFamilyId());
            throw new InvalidRefreshTokenException("Sessão revogada por segurança. Faça login novamente.");
        }

        if (existing.getExpiresAt().isBefore(Instant.now())) {
            existing.setRevoked(true);
            refreshTokenRepository.save(existing);
            throw new InvalidRefreshTokenException("Sessão expirada. Faça login novamente.");
        }

        // Rotaciona: revoga o token atual e emite um novo na mesma família
        existing.setRevoked(true);
        refreshTokenRepository.save(existing);

        String newRawToken = persistNewToken(existing.getUser(), existing.getFamilyId());
        return new RotationResult(existing.getUser(), newRawToken);
    }

    @Transactional
    public void revokeToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return;
        }
        refreshTokenRepository.findByTokenHash(hashToken(rawToken))
                .ifPresent(token -> refreshTokenRepository.revokeAllByFamilyId(token.getFamilyId()));
    }

    @Transactional
    public void revokeAllForUser(User user) {
        refreshTokenRepository.revokeAllByUser(user);
    }

    private String persistNewToken(User user, String familyId) {
        String rawToken = generateOpaqueToken();
        RefreshToken refreshToken = RefreshToken.builder()
                .tokenHash(hashToken(rawToken))
                .familyId(familyId)
                .user(user)
                .expiresAt(Instant.now().plusMillis(refreshExpirationMs))
                .revoked(false)
                .build();
        refreshTokenRepository.save(refreshToken);
        return rawToken;
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[TOKEN_BYTE_LENGTH];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    String hashToken(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Algoritmo SHA-256 indisponível na JVM.", ex);
        }
    }
}
