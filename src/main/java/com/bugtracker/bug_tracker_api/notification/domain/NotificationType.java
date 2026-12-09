package com.bugtracker.bug_tracker_api.notification.domain;

public enum NotificationType {
    TicketAssigned,
    DeadlineRequested,
    DeadlineApproved,
    DeadlineRejected,
    FixSubmitted,
    FixAccepted,
    FixRejected,
    NewComment,
    ProjectInvite,
    RemovedFromProject,
    ProjectClosed
}
