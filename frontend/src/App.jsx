import { useEffect, useState } from "react";
import Login from "./Login";
import { api, isLoggedIn, getRefreshToken, setTokens } from "./api";

const statusToRu = { Free: "Открыт", InProgress: "В работе", UnderReview: "На проверке", Closed: "Закрыт" };
const priorityToRu = { Low: "Низкий", Mid: "Средний", High: "Высокий", Critical: "Критический" };
const priorityToBack = { "Низкий": "Low", "Средний": "Mid", "Высокий": "High", "Критический": "Critical" };
const statusBadgeClass = { Free: "stat-red", InProgress: "stat-blue", UnderReview: "stat-yellow", Closed: "stat-green" };

export default function App() {
  const [authed, setAuthed] = useState(isLoggedIn());
  const [view, setView] = useState("projects");
  const [projectTab, setProjectTab] = useState("active");
  
  const [activeProject, setActiveProject] = useState(null);
  const [activeBug, setActiveBug] = useState(null);
  const [ticketDetails, setTicketDetails] = useState(null);
  const [deadlineReqs, setDeadlineReqs] = useState([]);
  const [projects, setProjects] = useState([]);
  const [allBugs, setAllBugs] = useState([]);
  const [bugs, setBugs] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [teamMembers, setTeamMembers] = useState([]);

  const [tab, setTab] = useState("Все");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(8);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [modal, setModal] = useState(null);
  const [releaseVersion, setReleaseVersion] = useState("v1.0.4");
  const [notifyUsers, setNotifyUsers] = useState(true);
  const [returnReason, setReturnReason] = useState("Баг воспроизводится");
  const [returnComment, setReturnComment] = useState("");
  const [returnAssignee, setReturnAssignee] = useState("");
  
  const [activeFixId, setActiveFixId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");

  const [ticketForm, setTicketForm] = useState({ title: "", description: "", steps: "", priority: "", deadline: "" });
  const [ticketErrors, setTicketErrors] = useState({});
  const [projectForm, setProjectForm] = useState({ name: "", description: "", linkToRepo: "" });
  const [projectErrors, setProjectErrors] = useState({});
  const [fixForm, setFixForm] = useState({ commitHash: "", description: "" });
  const [fixError, setFixError] = useState("");
  const [inviteForm, setInviteForm] = useState({ email: "", role: "Tester" });
  const [inviteError, setInviteError] = useState("");
  const [inviteSuccess, setInviteSuccess] = useState("");
  const [deadlineForm, setDeadlineForm] = useState({ deadline: "", reason: "" });
  const [deadlineError, setDeadlineError] = useState("");
  const [directDeadline, setDirectDeadline] = useState("");
  const [reportSearchQuery, setReportSearchQuery] = useState("");

  const userName = localStorage.getItem("user_name") || "Пользователь";
  const userSurname = localStorage.getItem("user_surname") || "";
  const initials = (userName[0] || "") + (userSurname[0] || "");
  const userEmail = localStorage.getItem("user_email") || "";

  const unreadCount = notifications.filter(n => !n.isRead).length;

  useEffect(() => {
    if (authed) loadAllData();
  }, [authed]);

  async function loadAllData() {
    setLoading(true);
    setError("");
    try {
      const data = await api.getProjects();
      const withStats = await Promise.all(data.map(async (p) => {
        try {
          const tickets = await api.getTickets(p.id);
          return {
            ...p,
            open: tickets.filter(t => t.status === "Free").length,
            progress: tickets.filter(t => t.status === "InProgress").length,
            review: tickets.filter(t => t.status === "UnderReview").length,
            closed: tickets.filter(t => t.status === "Closed").length,
          };
        } catch { return { ...p, open: 0, progress: 0, review: 0, closed: 0 }; }
      }));
      
      withStats.sort((a, b) => {
        if (!a.closedAt && b.closedAt) return -1;
        if (a.closedAt && !b.closedAt) return 1;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });

      setProjects(withStats);

      const all = [];
      for (const p of data) {
        try {
          const t = await api.getTickets(p.id);
          t.forEach(ticket => all.push({ ...ticket, projectName: p.name, projectId: p.id }));
        } catch {}
      }
      setAllBugs(all);

      try { setNotifications(await api.getNotifications()); } catch {}
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function openProject(p) {
    setActiveProject(p);
    setLoading(true);
    setError("");
    try {
      const tickets = await api.getTickets(p.id);
      setBugs(tickets);
      try {
        const reqs = await api.getPendingDeadlineRequests(p.id);
        setDeadlineReqs(reqs);
      } catch { setDeadlineReqs([]); }
      setView("bugs");
      setTab("Все");
      setSearchQuery("");
      setFilterStatus("");
      setFilterPriority("");
      setCurrentPage(1);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function openTeam(p) {
    setActiveProject(p);
    setView("team");
    setLoading(true);
    try {
      const members = await api.getProjectMembers(p.id);
      setTeamMembers(members);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  async function openTicket(b) {
    setActiveBug(b);
    setComments([]);
    setCommentText("");
    setTicketDetails(null);
    setDirectDeadline(new Date(b.deadline).toISOString().slice(0, 10));
    setView("ticket");
    try {
      const c = await api.getComments(b.id);
      setComments(c);
      try {
        const details = await api.getTicketDetails(b.id);
        setTicketDetails(details);
      } catch {}
    } catch {}
  }

  async function markAllNotificationsRead() {
    try { await api.markAllNotificationsRead(); } catch {}
    setNotifications(notifications.map(n => ({ ...n, isRead: true })));
  }

  async function submitProject(e) {
    e.preventDefault();
    const errs = {};
    if (projectForm.name.length < 3) errs.name = "Не короче 3 символов";
    if (projectForm.description.length < 10) errs.description = "Не короче 10 символов";
    if (!projectForm.linkToRepo.startsWith("http")) errs.linkToRepo = "Нужна http/https ссылка";
    if (Object.keys(errs).length) return setProjectErrors(errs);
    
    try {
      await api.createProject(projectForm);
      setProjectForm({ name: "", description: "", linkToRepo: "" });
      setProjectErrors({});
      setView("projects");
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function submitTicket(e) {
    e.preventDefault();
    const errs = {};
    if (ticketForm.title.length < 5) errs.title = "Не короче 5 символов";
    if (ticketForm.description.length < 10) errs.description = "Не короче 10 символов";
    if (ticketForm.steps.length < 10) errs.steps = "Не короче 10 символов";
    if (!ticketForm.priority) errs.priority = "Выберите приоритет";
    if (!ticketForm.deadline) errs.deadline = "Укажите дедлайн";
    if (Object.keys(errs).length) return setTicketErrors(errs);

    const fullDescription = `${ticketForm.description}\n\nШаги воспроизведения:\n${ticketForm.steps}`;

    try {
      await api.createTicket(activeProject.id, {
        title: ticketForm.title,
        description: fullDescription,
        priority: priorityToBack[ticketForm.priority],
        deadline: new Date(ticketForm.deadline + "T23:59:00Z").toISOString(),
      });
      setTicketForm({ title: "", description: "", steps: "", priority: "", deadline: "" });
      setTicketErrors({});
      const tickets = await api.getTickets(activeProject.id);
      setBugs(tickets);
      setView("bugs");
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function handleCloseProject() {
    if (!window.confirm("Вы уверены, что хотите закрыть проект? Это действие нельзя отменить.")) return;
    try {
      await api.closeProject(activeProject.id);
      setView("projects");
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function handleLeaveProject() {
    if (!window.confirm("Вы уверены, что хотите покинуть проект?")) return;
    try {
      await api.leaveProject(activeProject.id);
      setView("projects");
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function takeTicket() {
    try {
      const updated = await api.takeTicket(activeBug.id);
      setActiveBug({ ...activeBug, ...updated });
      setBugs(prev => prev.map(x => x.id === updated.id ? { ...x, ...updated } : x));
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function submitCloseTicket(e) {
    e.preventDefault();
    try {
      await api.closeTicket(activeBug.id);
      setActiveBug({ ...activeBug, status: "Closed" });
      setBugs(prev => prev.map(x => x.id === activeBug.id ? { ...x, status: "Closed" } : x));
      setModal(null);
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function submitReturnTicket(e) {
    e.preventDefault();
    try {
      if (ticketDetails?.fixes?.length > 0) {
        const lastFix = ticketDetails.fixes[ticketDetails.fixes.length - 1];
        await api.reviewFix(activeBug.id, lastFix.id, "Rejected");
      }
      setModal(null);
      const tickets = await api.getTickets(activeProject.id);
      setBugs(tickets);
      const upd = tickets.find(t => t.id === activeBug.id);
      if (upd) setActiveBug(upd);
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function handleReviewFix(fixId, status) {
    try {
      await api.reviewFix(activeBug.id, fixId, status);
      const tickets = await api.getTickets(activeProject.id);
      setBugs(tickets);
      const upd = tickets.find(t => t.id === activeBug.id);
      if (upd) setActiveBug(upd);
      const details = await api.getTicketDetails(activeBug.id);
      setTicketDetails(details);
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function submitRejectFix(e) {
    e.preventDefault();
    setRejectError("");
    if (rejectReason.length < 5) return setRejectError("Причина должна быть не короче 5 символов");
    
    try {
      await api.reviewFix(activeBug.id, activeFixId, "Rejected", rejectReason);
      setModal(null);
      setRejectReason("");
      setActiveFixId(null);
      
      const tickets = await api.getTickets(activeProject.id);
      setBugs(tickets);
      const upd = tickets.find(t => t.id === activeBug.id);
      if (upd) setActiveBug(upd);
      const details = await api.getTicketDetails(activeBug.id);
      setTicketDetails(details);
      await loadAllData();
    } catch (err) { 
      setRejectError(err.message); 
    }
  }

  async function submitComment(e) {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      const c = await api.addComment(activeBug.id, commentText);
      setComments([...comments, c]);
      setCommentText("");
      if (ticketDetails) {
        setTicketDetails({ ...ticketDetails, comments: [...(ticketDetails.comments || []), c] });
      }
    } catch (err) { setError(err.message); }
  }

  async function submitDirectDeadline(e) {
    e.preventDefault();
    if (!directDeadline) return;
    try {
      const updated = await api.updateDeadline(activeBug.id, new Date(directDeadline + "T23:59:00Z").toISOString());
      setActiveBug(updated);
      setBugs(prev => prev.map(x => x.id === updated.id ? updated : x));
      await loadAllData();
      alert("Дедлайн успешно изменен");
    } catch (err) { setError(err.message); }
  }

  async function submitFix(e) {
    e.preventDefault();
    setFixError("");
    if (!fixForm.commitHash.trim()) return setFixError("Укажите хэш коммита");
    if (fixForm.description.length < 10) return setFixError("Описание от 10 символов");
    try {
      await api.createFix(activeBug.id, fixForm);
      setFixForm({ commitHash: "", description: "" });
      setModal(null);
      const tickets = await api.getTickets(activeProject.id);
      setBugs(tickets);
      const upd = tickets.find(t => t.id === activeBug.id);
      if (upd) setActiveBug(upd);
      await loadAllData();
    } catch (err) { setFixError(err.message); }
  }

  async function handleReviewDeadline(reqId, approve) {
    let reason = "";
    if (!approve) {
      reason = window.prompt("Укажите причину отклонения:");
      if (!reason) return;
    }
    try {
      await api.reviewDeadlineRequest(reqId, { approve, rejectionReason: reason });
      const reqs = await api.getPendingDeadlineRequests(activeProject.id);
      setDeadlineReqs(reqs);
      const tickets = await api.getTickets(activeProject.id);
      setBugs(tickets);
      await loadAllData();
    } catch (err) { setError(err.message); }
  }

  async function submitDeadlineRequest(e) {
    e.preventDefault();
    setDeadlineError("");
    if (!deadlineForm.deadline) return setDeadlineError("Укажите дату");
    if (deadlineForm.reason.length < 5) return setDeadlineError("Причина от 5 символов");
    try {
      await api.createDeadlineRequest(activeBug.id, {
        requestedDeadline: new Date(deadlineForm.deadline + "T23:59:00Z").toISOString(),
        reason: deadlineForm.reason,
      });
      setDeadlineForm({ deadline: "", reason: "" });
      setModal(null);
      setError("");
      alert("Запрос отправлен");
    } catch (err) { setDeadlineError(err.message); }
  }

  async function submitInvite(e) {
    e.preventDefault();
    setInviteError("");
    setInviteSuccess("");
    if (!inviteForm.email.includes("@")) return setInviteError("Некорректный email");
    
    try {
      await api.inviteMember(activeProject.id, inviteForm);
      setInviteSuccess("Участник приглашён");
      setInviteForm({ email: "", role: "Tester" });
      const members = await api.getProjectMembers(activeProject.id);
      setTeamMembers(members);
    } catch (err) { 
      setInviteError(err.message); 
    }
  }

  function goToTicketFromNotif(ticketId) {
    const foundBug = allBugs.find(b => b.id === ticketId);
    if (foundBug) {
      setActiveProject(projects.find(p => p.id === foundBug.projectId));
      setActiveBug(foundBug);
      setNotifOpen(false);
      setView("ticket");
      api.getComments(ticketId).then(setComments).catch(() => {});
      api.getTicketDetails(ticketId).then(setTicketDetails).catch(() => {});
    }
  }

  async function logout() {
    try { await api.logout(getRefreshToken()); } catch {}
    setTokens(null, null);
    localStorage.clear();
    setAuthed(false);
    setProjects([]);
    setBugs([]);
    setView("projects");
  }

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  const activeCount = bugs.filter(b => b.status !== "Closed").length;
  const closedCount = bugs.filter(b => b.status === "Closed").length;
  const displayedProjects = projects.filter(p => projectTab === "active" ? !p.closedAt : p.closedAt);

  const displayedBugs = bugs.filter(b => {
    if (tab === "Открытые" && b.status !== "Free") return false;
    if (tab === "В работе" && b.status !== "InProgress") return false;
    if (tab === "На проверке" && b.status !== "UnderReview") return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (!b.title.toLowerCase().includes(q) && !b.id.toLowerCase().includes(q)) return false;
    }
    if (filterStatus && b.status !== filterStatus) return false;
    if (filterPriority && b.priority !== filterPriority) return false;
    return true;
  });

  const totalPages = Math.ceil(displayedBugs.length / itemsPerPage);
  const paginatedBugs = displayedBugs.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/icons/logo.svg" alt="" className="brand-icon" />
          <span>BugTrack</span>
        </div>

        <div className="section-title">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav className="nav">
          <a className={`nav-item ${view === "overview" ? "active" : ""}`} onClick={() => setView("overview")}>
            <img src="/icons/grid.svg" alt="" /> Обзор
          </a>
          <a className={`nav-item ${view === "projects" ? "active" : ""}`} onClick={() => setView("projects")}>
            <img src="/icons/folder.svg" alt="" /> Список ПО <span className="nav-count">{projects.length}</span>
          </a>
          <a className={`nav-item ${view === "all-bugs" ? "active" : ""}`} onClick={() => setView("all-bugs")}>
            <img src="/icons/bug.svg" alt="" /> Все баги
          </a>
          <a className={`nav-item ${view === "team" ? "active" : ""}`} onClick={() => setView("team")}>
            <img src="/icons/users.svg" alt="" /> Команда
          </a>
          <a className={`nav-item ${view === "reports" ? "active" : ""}`} onClick={() => setView("reports")}>
            <img src="/icons/chart.svg" alt="" /> Отчёты
          </a>
        </nav>

        <div className="sidebar-bottom">
          <nav className="nav">
            <a className="nav-item"><img src="/icons/settings.svg" alt="" /> Настройки</a>
            <a className="nav-item"><img src="/icons/help.svg" alt="" /> Помощь</a>
            <a className="nav-item" onClick={logout} style={{ cursor: "pointer", color: "#DC2626", fontWeight: 500 }}>Выйти</a>
          </nav>
        </div>
      </aside>

      <div className="content">
        <header className="topbar">
          <div className="crumbs">
            <span>Рабочее пространство</span>
            <span className="sep">›</span>
            {view === "projects" && <span className="current">Список ПО</span>}
            {view === "overview" && <span className="current">Обзор</span>}
            {view === "all-bugs" && <span className="current">Все баги</span>}
            {view === "reports" && <span className="current">Отчёты</span>}
            {view === "team" && <><span onClick={() => setView("projects")} style={{ cursor: "pointer" }}>Список ПО</span><span className="sep">›</span><span className="current">Команда</span></>}
            {view === "createProject" && <><span onClick={() => setView("projects")} style={{ cursor: "pointer" }}>Список ПО</span><span className="sep">›</span><span className="current">Загрузить ПО</span></>}
            {view === "bugs" && <><span onClick={() => setView("projects")} style={{ cursor: "pointer" }}>Список ПО</span><span className="sep">›</span><span className="current">{activeProject?.name}</span></>}
            {view === "create" && <><span onClick={() => setView("bugs")} style={{ cursor: "pointer" }}>{activeProject?.name}</span><span className="sep">›</span><span className="current">Создать тикет</span></>}
            {view === "ticket" && <><span onClick={() => setView("bugs")} style={{ cursor: "pointer" }}>{activeProject?.name}</span><span className="sep">›</span><span className="current">{activeBug?.title}</span></>}
          </div>

          <div className="topbar-right">
            <div className="notif-wrapper">
              <button className="icon-btn" onClick={() => setNotifOpen(!notifOpen)}>
                <img src={unreadCount > 0 ? "/icons/bell-active.svg" : "/icons/bell.svg"} alt="" style={{ width: 40, height: 40, opacity: unreadCount > 0 ? 1 : 0.6 }} />
              </button>
              {notifOpen && (
                <div className="notif-dropdown">
                  <div className="notif-head">
                    <span>Уведомления</span>
                    {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
                  </div>
                  {notifications.length === 0 ? (
                    <div style={{ padding: 20, textAlign: "center", color: "#9CA3AF", fontSize: 13 }}>Нет уведомлений</div>
                  ) : (
                    <>
                      <div className="notif-list">
                        {notifications.map(n => (
                          <div key={n.id} className={`notif-item ${n.isRead ? 'read' : 'unread'}`} onClick={() => n.ticketId && goToTicketFromNotif(n.ticketId)}>
                            <div className="notif-dot"></div>
                            <div>
                              <div className="notif-text">{n.message}</div>
                              <div className="notif-date">{new Date(n.createdAt).toLocaleString("ru-RU", { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <button className="notif-read-btn" onClick={markAllNotificationsRead}>Отметить все как прочитанные</button>
                    </>
                  )}
                </div>
              )}
            </div>
            <div className="profile">
              <div className="avatar">{initials || "Я"}</div>
              <div className="profile-info">
                <div className="name">{userName} {userSurname}</div>
                <div className="role">{userEmail}</div>
              </div>
            </div>
          </div>
        </header>

        <main className="main">
          {error && (
            <div className="alert-error" style={{ marginBottom: 16 }}>
              {error}
              <button style={{ marginLeft: 12, color: "#991B1B", textDecoration: "underline" }} onClick={() => setError("")}>Закрыть</button>
            </div>
          )}

          {view === "bugs" && (
            <>
              <div className="page-head" style={{ marginBottom: 24, alignItems: "flex-start" }}>
                <div>
                  <div className="title-wrap" style={{ marginBottom: 6 }}>
                    <h1 style={{ fontSize: 26, fontWeight: 700 }}>Список багов</h1>
                    <span className="badge-count" style={{ fontSize: 13, padding: "4px 10px" }}>{bugs.length} багов</span>
                    {activeProject?.closedAt && <span className="badge stat-green" style={{ marginLeft: 8 }}>Закрыт</span>}
                  </div>
                  <p className="subtitle" style={{ fontSize: 14, color: "#6B7280", display: "flex", alignItems: "center", gap: 8 }}>
                    <img src="/icons/folder.svg" alt="" style={{ width: 16, height: 16, opacity: 0.6 }} />
                    {activeProject?.name} · {activeCount} активных · {closedCount} закрытых
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="btn-secondary" onClick={() => setView("team")}>Команда</button>
                  <button className="btn-secondary" onClick={handleLeaveProject} style={{ color: "#DC2626", borderColor: "#FECACA" }}>Покинуть</button>
                  <button className="btn-secondary" onClick={handleCloseProject}>Закрыть проект</button>
                  {!activeProject?.closedAt && activeProject?.myRole === "Tester" && (
                    <button className="btn-primary" onClick={() => setView("create")} style={{ padding: "10px 16px", fontSize: 14 }}>
                      <img src="/icons/plus.svg" alt="" style={{ width: 16, height: 16 }} /> Создать тикет
                    </button>
                  )}
                </div>
              </div>

              {deadlineReqs.length > 0 && activeProject?.myRole === "Tester" && (
                <div className="card" style={{ marginBottom: 24, borderColor: "#F97316" }}>
                  <h2 style={{ color: "#F97316" }}>Запросы на изменение дедлайна</h2>
                  {deadlineReqs.map(r => (
                    <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #E5E7EB", padding: "12px 0" }}>
                      <div>
                        <div style={{ fontSize: 14 }}>Запрос от <strong>{r.requestedByEmail}</strong>: перенести на {new Date(r.requestedDeadline).toLocaleDateString("ru-RU")}</div>
                        <div className="muted" style={{ fontSize: 13 }}>Причина: {r.reason}</div>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button className="btn-secondary" onClick={() => handleReviewDeadline(r.id, false)}>Отклонить</button>
                        <button className="btn-primary" onClick={() => handleReviewDeadline(r.id, true)}>Одобрить</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ marginBottom: 20, borderBottom: "1px solid #E5E7EB", display: "flex", gap: 24 }}>
                {["Все", "Открытые", "В работе", "На проверке"].map(t => {
                  const map = { Открытые: "Free", "В работе": "InProgress", "На проверке": "UnderReview" };
                  const key = map[t];
                  const count = t === "Все" ? bugs.length : bugs.filter(b => b.status === key).length;
                  return (
                    <button key={t} onClick={() => { setTab(t); setCurrentPage(1); }} style={{ background: "none", border: "none", padding: "0 0 12px 0", fontSize: 14, fontWeight: 500, color: tab === t ? "#F97316" : "#6B7280", borderBottom: tab === t ? "2px solid #F97316" : "2px solid transparent", cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
                      {t} <span style={{ background: "#F3F4F6", padding: "2px 8px", borderRadius: 10, fontSize: 12, color: tab === t ? "#F97316" : "#6B7280" }}>{count}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 24 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div className="search-box" style={{ width: 400, background: "#FFF", border: "1px solid #E5E7EB", borderRadius: 8, padding: "0 16px", height: 40 }}>
                    <img src="/icons/search.svg" alt="" style={{ width: 18, height: 18, opacity: 0.4 }} />
                    <input placeholder="Поиск по ID или названию" value={searchQuery} onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }} style={{ border: "none", outline: "none", width: "100%", fontSize: 14, marginLeft: 10 }} />
                  </div>
                </div>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <button style={{ background: "none", border: "none", cursor: "pointer", padding: 8 }}>
                    <img src="/icons/filter.svg" alt="" style={{ width: 18, height: 18, opacity: 0.6 }} />
                  </button>
                  <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setCurrentPage(1); }} style={{ padding: "8px 12px", border: filterStatus ? "1px solid #F97316" : "1px solid #E5E7EB", borderRadius: 8, fontSize: 14, color: filterStatus ? "#F97316" : "#4B5563", outline: "none", background: "#FFF" }}>
                    <option value="">Все статусы</option>
                    <option value="Free">Открытые</option>
                    <option value="InProgress">В работе</option>
                    <option value="UnderReview">На проверке</option>
                    <option value="Closed">Закрытые</option>
                  </select>
                  <select value={filterPriority} onChange={e => { setFilterPriority(e.target.value); setCurrentPage(1); }} style={{ padding: "8px 12px", border: filterPriority ? "1px solid #F97316" : "1px solid #E5E7EB", borderRadius: 8, fontSize: 14, color: filterPriority ? "#F97316" : "#4B5563", outline: "none", background: "#FFF" }}>
                    <option value="">Все приоритеты</option>
                    <option value="Critical">Критический</option>
                    <option value="High">Высокий</option>
                    <option value="Mid">Средний</option>
                    <option value="Low">Низкий</option>
                  </select>
                  {(filterStatus || filterPriority || searchQuery) && (
                    <button onClick={() => { setFilterStatus(""); setFilterPriority(""); setSearchQuery(""); setCurrentPage(1); }} style={{ background: "none", border: "none", color: "#F97316", fontSize: 13, cursor: "pointer", marginLeft: 8 }}>
                      ✕ Сбросить фильтры
                    </button>
                  )}
                </div>
              </div>

              <div style={{ background: "#FFF", border: "1px solid #E5E7EB", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ display: "grid", gridTemplateColumns: "90px 1fr 130px 130px 180px 120px 120px", padding: "12px 20px", background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", fontSize: 12, fontWeight: 600, color: "#6B7280" }}>
                  <span>ID</span><span>Заголовок</span><span>Статус</span><span>Приоритет</span><span>Исполнитель</span><span>Дедлайн</span><span>Создан</span>
                </div>
                {displayedBugs.length === 0 ? (
                  <div style={{ padding: "80px 24px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center" }}>
                    <div style={{ width: 80, height: 80, background: "#FFF7ED", borderRadius: 16, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 24 }}>
                      <img src="/icons/bug.svg" alt="" style={{ width: 40, height: 40 }} />
                    </div>
                    <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8, color: "#111827" }}>Багов пока нет</h3>
                    <p style={{ color: "#6B7280", fontSize: 15, marginBottom: 24, maxWidth: 400, lineHeight: 1.5 }}>В проекте пока нет багов. Создайте первый тикет, чтобы команда могла отслеживать и исправлять ошибки.</p>
                    {!activeProject?.closedAt && activeProject?.myRole === "Tester" && <button className="btn-primary" onClick={() => setView("create")} style={{ padding: "10px 16px" }}><img src="/icons/plus.svg" alt="" /> Создать тикет</button>}
                  </div>
                ) : (
                  <>
                    {paginatedBugs.map(b => (
                      <div key={b.id} onClick={() => openTicket(b)} style={{ display: "grid", gridTemplateColumns
