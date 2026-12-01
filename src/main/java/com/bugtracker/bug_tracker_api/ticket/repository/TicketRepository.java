package com.bugtracker.bug_tracker_api.ticket.repository;

import com.bugtracker.bug_tracker_api.ticket.domain.Ticket;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface TicketRepository extends JpaRepository<Ticket, UUID> {

    List<Ticket> findAllByProjectId(UUID projectId);
}
