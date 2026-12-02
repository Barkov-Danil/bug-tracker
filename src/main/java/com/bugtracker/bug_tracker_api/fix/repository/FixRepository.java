package com.bugtracker.bug_tracker_api.fix.repository;

import com.bugtracker.bug_tracker_api.fix.domain.Fix;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface FixRepository extends JpaRepository<Fix, UUID> {

    List<Fix> findAllByTicketId(UUID ticketId);

    boolean existsByTicketIdAndFullCommitHash(UUID ticketId, String fullCommitHash);
}