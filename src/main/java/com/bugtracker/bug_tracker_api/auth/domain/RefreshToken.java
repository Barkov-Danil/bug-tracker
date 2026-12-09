package com.bugtracker.bug_tracker_api.auth.domain;

import com.bugtracker.bug_tracker_api.user.domain.User;
import jakarta.persistence.*;
import lombok.Data;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "refresh_tokens")
@Data
public class RefreshToken {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String token;

    @OneToOne
    @JoinColumn(name = "user_id", referencedColumnName = "id", nullable = false)
    private User user;

    @Column(nullable = false)
    private OffsetDateTime expiryDate;

    public boolean isExpired() {
        return expiryDate.isBefore(OffsetDateTime.now());
    }
}