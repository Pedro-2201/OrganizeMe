package com.pedro_2201.organizeme_api.auth.config;

import com.pedro_2201.organizeme_api.auth.filter.JwtAuthFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration // Indica que a classe contém definições de beans de configuração do Spring
@EnableWebSecurity // Habilita a segurança web customizada do Spring Security
@RequiredArgsConstructor // Gera construtor com os campos 'final' para injeção de dependências
public class SecurityConfig {

    private final JwtAuthFilter jwtAuthFilter; // Filtro de autenticação JWT
    private final AuthenticationProvider authenticationProvider; // Provedor de autenticação
    private final RestAuthenticationEntryPoint authenticationEntryPoint; // Resposta JSON 401 para requisições não autenticadas
    private final RestAccessDeniedHandler accessDeniedHandler; // Resposta JSON 403 para acesso negado

    // Configura a cadeia de filtros de segurança (rotas públicas, autenticação e sessão stateless)
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable) // Desabilita CSRF pois a API utiliza autenticação JWT stateless
                .cors(cors -> cors.configurationSource(corsConfigurationSource())) // Aplica as configurações de CORS
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/auth/register", "/api/auth/login", "/api/auth/refresh", "/api/auth/logout").permitAll() // Rotas públicas de autenticação
                        .requestMatchers("/swagger-ui/**", "/v3/api-docs/**", "/swagger-ui.html").permitAll() // Documentação Swagger pública
                        .anyRequest().authenticated() // Todas as outras rotas (incluindo /auth/me) exigem autenticação prévia
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(authenticationEntryPoint) // Trata 401 com JSON padronizado
                        .accessDeniedHandler(accessDeniedHandler) // Trata 403 com JSON padronizado
                )
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS) // Sem estado (Stateless): sem sessões no servidor
                )
                .authenticationProvider(authenticationProvider) // Registra o provedor de autenticação customizado
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class); // Registra o filtro JWT antes do filtro padrão de autenticação

        return http.build();
    }

    // Configuração de CORS para permitir requisições de clientes frontend (como Vite/React)
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOrigins(List.of("http://localhost:5173", "http://localhost:3000")); // Origens permitidas
        configuration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")); // Métodos HTTP permitidos
        configuration.setAllowedHeaders(List.of("Authorization", "Content-Type")); // Headers HTTP permitidos
        configuration.setAllowCredentials(true); // Permite o envio de credenciais entre origens

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration); // Aplica a configuração a todas as rotas da API
        return source;
    }
}
