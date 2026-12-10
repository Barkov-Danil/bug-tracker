package com.bugtracker.bug_tracker_api.auth.web;

import com.bugtracker.bug_tracker_api.auth.domain.RefreshToken;
import com.bugtracker.bug_tracker_api.auth.repository.RefreshTokenRepository;
import com.bugtracker.bug_tracker_api.auth.service.JwtService;
import com.bugtracker.bug_tracker_api.auth.web.dto.AuthResponse;
import com.bugtracker.bug_tracker_api.auth.web.dto.LoginRequest;
import com.bugtracker.bug_tracker_api.auth.web.dto.RefreshRequest;
import com.bugtracker.bug_tracker_api.auth.web.dto.RegisterRequest;
import com.bugtracker.bug_tracker_api.common.exception.ConflictException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.common.exception.UnauthorizedException;
import com.bugtracker.bug_tracker_api.user.domain.User;
import com.bugtracker.bug_tracker_api.user.repository.UserRepository;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtService jwtService;

    @PostMapping("/register")
    @Transactional
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        if (userRepository.findByEmail(request.email()).isPresent()) {
            throw new ConflictException("Пользователь с таким email уже существует");
        }

        User user = new User();
        user.setSurname(request.surname());
        user.setName(request.name());
        user.setEmail(request.email());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        userRepository.save(user);

        return generateAuthResponse(user);
    }

    @PostMapping("/login")
    @Transactional
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Неверный пароль");
        }

        return generateAuthResponse(user);
    }

    @PostMapping("/refresh")
    @Transactional
    public AuthResponse refreshToken(@RequestBody RefreshRequest request) {
        RefreshToken refreshToken = refreshTokenRepository.findByToken(request.refreshToken())
                .orElseThrow(() -> new UnauthorizedException("Refresh token не найден"));

        if (refreshToken.isExpired()) {
            refreshTokenRepository.delete(refreshToken);
            throw new UnauthorizedException("Refresh token истек. Войдите заново.");
        }

        String newAccessToken = jwtService.generateAccessToken(refreshToken.getUser());

        return new AuthResponse(newAccessToken, refreshToken.getToken());
    }

    @PostMapping("/logout")
    @Transactional
    public ResponseEntity<String> logout(@RequestBody RefreshRequest request) {
        refreshTokenRepository.findByToken(request.refreshToken())
                .ifPresent(refreshTokenRepository::delete);
        return ResponseEntity.ok("Вы вышли из системы");
    }

    private AuthResponse generateAuthResponse(User user) {
        String accessToken = jwtService.generateAccessToken(user);

        String refreshTokenValue = UUID.randomUUID().toString();

        refreshTokenRepository.deleteByUser(user);

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setToken(refreshTokenValue);
        refreshToken.setUser(user);
        refreshToken.setExpiryDate(OffsetDateTime.now().plusDays(30));
        refreshTokenRepository.save(refreshToken);

        return new AuthResponse(accessToken, refreshTokenValue);
    }
}