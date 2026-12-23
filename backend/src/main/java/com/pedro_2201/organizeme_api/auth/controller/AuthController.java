package com.pedro_2201.organizeme_api.auth.controller;

import com.pedro_2201.organizeme_api.auth.dto.AuthResponseDTO;
import com.pedro_2201.organizeme_api.auth.dto.LoginRequestDTO;
import com.pedro_2201.organizeme_api.auth.dto.RegisterRequestDTO;
import com.pedro_2201.organizeme_api.auth.model.User;
import com.pedro_2201.organizeme_api.auth.service.AuthService;
import com.pedro_2201.organizeme_api.auth.service.JwtService;
import com.pedro_2201.organizeme_api.auth.service.RefreshTokenService;
import com.pedro_2201.organizeme_api.common.exception.InvalidRefreshTokenException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@Tag(name = "Autenticação", description = "Cadastro, login, renovação de sessão (refresh), logout e validação do usuário") // Nome e descrição do grupo no Swagger UI
@RestController // Combina @Controller + @ResponseBody (retorna JSON automaticamente)
@RequestMapping("/api/auth") // Prefixo de todas as rotas dessa classe
@RequiredArgsConstructor // Gera construtor com os campos 'final' para injeção de dependências
public class AuthController {

    public static final String TOKEN_COOKIE_NAME = "organizeme_token";
    public static final String REFRESH_COOKIE_NAME = "organizeme_refresh_token";

    private final AuthService authService; // Injeta o serviço para usar os métodos de negócio de autenticação
    private final JwtService jwtService; // Injeta o serviço JWT para obter o tempo de expiração do access cookie
    private final RefreshTokenService refreshTokenService; // Injeta o serviço para obter o tempo de expiração do refresh cookie

    @SecurityRequirements // Sobrescreve o cadeado global: rota pública (não exige token prévio)
    @Operation(summary = "Cadastrar novo usuário", description = "Cria uma nova conta, emite os cookies HttpOnly de Access Token e Refresh Token e retorna o Access Token.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Usuário cadastrado com sucesso"),
            @ApiResponse(responseCode = "400", description = "Dados inválidos na requisição", content = @Content),
            @ApiResponse(responseCode = "409", description = "E-mail já cadastrado", content = @Content)
    })
    @PostMapping("/register")
    public ResponseEntity<AuthResponseDTO> register(
            @Valid @RequestBody RegisterRequestDTO request,
            HttpServletRequest httpRequest
    ) {
        AuthService.AuthSession session = authService.register(request);
        ResponseCookie accessCookie = buildAccessCookie(session.authResponse().token(), jwtService.getJwtExpirationSeconds(), httpRequest);
        ResponseCookie refreshCookie = buildRefreshCookie(session.refreshToken(), refreshTokenService.getRefreshExpirationSeconds(), httpRequest);
        return ResponseEntity.status(HttpStatus.CREATED)
                .header(HttpHeaders.SET_COOKIE, accessCookie.toString())
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .body(session.authResponse());
    }

    @SecurityRequirements // Rota pública: não exige autenticação prévia
    @Operation(summary = "Realizar login", description = "Autentica as credenciais do usuário, emite os cookies HttpOnly de Access Token e Refresh Token e retorna o Access Token.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Login realizado com sucesso"),
            @ApiResponse(responseCode = "400", description = "Campos obrigatórios ausentes ou e-mail inválido", content = @Content),
            @ApiResponse(responseCode = "401", description = "E-mail ou senha incorretos", content = @Content)
    })
    @PostMapping("/login")
    public ResponseEntity<AuthResponseDTO> login(
            @Valid @RequestBody LoginRequestDTO request,
            HttpServletRequest httpRequest
    ) {
        AuthService.AuthSession session = authService.login(request);
        ResponseCookie accessCookie = buildAccessCookie(session.authResponse().token(), jwtService.getJwtExpirationSeconds(), httpRequest);
        ResponseCookie refreshCookie = buildRefreshCookie(session.refreshToken(), refreshTokenService.getRefreshExpirationSeconds(), httpRequest);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, accessCookie.toString())
                .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                .body(session.authResponse());
    }

    @SecurityRequirements // Rota pública: autenticada exclusivamente pelo cookie HttpOnly de Refresh Token
    @Operation(summary = "Renovar sessão", description = "Rotaciona o Refresh Token recebido via cookie HttpOnly e emite um novo par de cookies Access Token + Refresh Token.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Sessão renovada com sucesso"),
            @ApiResponse(responseCode = "401", description = "Refresh Token ausente, expirado, inválido ou revogado", content = @Content)
    })
    @PostMapping("/refresh")
    public ResponseEntity<AuthResponseDTO> refresh(
            @CookieValue(name = REFRESH_COOKIE_NAME, required = false) String refreshToken,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        try {
            AuthService.AuthSession session = authService.refresh(refreshToken);
            ResponseCookie accessCookie = buildAccessCookie(session.authResponse().token(), jwtService.getJwtExpirationSeconds(), httpRequest);
            ResponseCookie refreshCookie = buildRefreshCookie(session.refreshToken(), refreshTokenService.getRefreshExpirationSeconds(), httpRequest);
            return ResponseEntity.ok()
                    .header(HttpHeaders.SET_COOKIE, accessCookie.toString())
                    .header(HttpHeaders.SET_COOKIE, refreshCookie.toString())
                    .body(session.authResponse());
        } catch (InvalidRefreshTokenException ex) {
            // Limpa cookies inválidos/expirados no navegador antes de propagar 401
            httpResponse.addHeader(HttpHeaders.SET_COOKIE, buildAccessCookie("", 0, httpRequest).toString());
            httpResponse.addHeader(HttpHeaders.SET_COOKIE, buildRefreshCookie("", 0, httpRequest).toString());
            throw ex;
        }
    }

    @SecurityRequirements // Rota pública: revoga a família do refresh token e limpa os cookies
    @Operation(summary = "Realizar logout", description = "Revoga o Refresh Token no banco e limpa ambos os cookies HttpOnly de autenticação (maxAge=0).")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Sessão encerrada com sucesso")
    })
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = REFRESH_COOKIE_NAME, required = false) String refreshToken,
            HttpServletRequest httpRequest
    ) {
        authService.logout(refreshToken);
        ResponseCookie clearedAccessCookie = buildAccessCookie("", 0, httpRequest);
        ResponseCookie clearedRefreshCookie = buildRefreshCookie("", 0, httpRequest);
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, clearedAccessCookie.toString())
                .header(HttpHeaders.SET_COOKIE, clearedRefreshCookie.toString())
                .build();
    }

    @Operation(summary = "Obter usuário autenticado", description = "Valida a sessão atual (via cookie HttpOnly ou Bearer token) e retorna nome e e-mail do usuário.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Sessão válida"),
            @ApiResponse(responseCode = "401", description = "Não autenticado ou token inválido/expirado", content = @Content)
    })
    @GetMapping("/me")
    public ResponseEntity<Map<String, String>> me(@AuthenticationPrincipal User user) {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(Map.of("name", user.getName(), "email", user.getEmail()));
    }

    private ResponseCookie buildAccessCookie(String token, long maxAgeSeconds, HttpServletRequest request) {
        return ResponseCookie.from(TOKEN_COOKIE_NAME, token)
                .httpOnly(true)
                .secure(isSecureRequest(request))
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAgeSeconds)
                .build();
    }

    private ResponseCookie buildRefreshCookie(String token, long maxAgeSeconds, HttpServletRequest request) {
        return ResponseCookie.from(REFRESH_COOKIE_NAME, token)
                .httpOnly(true)
                .secure(isSecureRequest(request))
                .sameSite("Lax")
                .path("/api/auth") // Escopo restrito: só é enviado em requisições de /api/auth/*
                .maxAge(maxAgeSeconds)
                .build();
    }

    private boolean isSecureRequest(HttpServletRequest request) {
        return request.isSecure()
                || "https".equalsIgnoreCase(request.getHeader("X-Forwarded-Proto"));
    }
}
