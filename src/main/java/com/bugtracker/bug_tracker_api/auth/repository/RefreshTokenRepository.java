package com.bugtracker.bug_tracker_api.auth.repository;

import com.bugtracker.bug_tracker_api.auth.domain.RefreshToken;
import com.bugtracker.bug_tracker_api.user.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;

public interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {
    Optional<RefreshToken> findByToken(String token);
    @Transactional
    void deleteByUser(User user);
}