package com.bugtracker.bug_tracker_api.comment.repository;

import com.bugtracker.bug_tracker_api.comment.domain.Comment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface CommentRepository extends JpaRepository<Comment, UUID> {
    List<Comment> findAllByTicketIdOrderByCreatedAtAsc(UUID ticketId);
}