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
                      <div key={b.id} onClick={() => openTicket(b)} style={{ display: "grid", gridTemplateColumns: "90px 1fr 130px 130px 180px 120px 120px", padding: "16px 20px", borderBottom: "1px solid #E5E7EB", alignItems: "center", cursor: "pointer" }}>
                        <span style={{ color: "#6B7280", fontSize: 13 }}>{b.id.slice(0, 8)}</span>
                        <span style={{ fontWeight: 500, fontSize: 14 }}>{b.title}</span>
                        <span><span className={`badge ${statusBadgeClass[b.status]}`} style={{ padding: "4px 8px", fontSize: 12 }}>{statusToRu[b.status]}</span></span>
                        <span style={{ display: "flex", alignItems: "center", gap: 6, color: b.priority === "Critical" || b.priority === "High" ? "#111827" : "#6B7280", fontSize: 13 }}>
                          {b.priority === "Critical" && <span style={{ color: "#F97316" }}>↑↑</span>}
                          {b.priority === "High" && <span style={{ color: "#F97316" }}>↑</span>}
                          {b.priority === "Mid" && <span>—</span>}
                          {b.priority === "Low" && <span style={{ color: "#9CA3AF" }}>↓</span>}
                          {priorityToRu[b.priority]}
                        </span>
                        <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                          {b.assigneeEmails?.length > 0 ? (
                            <><div style={{ width: 24, height: 24, background: "#F3F4F6", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 600, color: "#4B5563" }}>{b.assigneeEmails[0][0].toUpperCase()}</div>{b.assigneeEmails[0].split("@")[0]}</>
                          ) : <span style={{ color: "#9CA3AF" }}>— Не назначен</span>}
                        </span>
                        <span style={{ fontSize: 13, color: new Date(b.deadline) < new Date() && b.status !== "Closed" ? "#DC2626" : "#4B5563" }}>
                          {new Date(b.deadline).toLocaleDateString("ru-RU")}
                          {new Date(b.deadline) < new Date() && b.status !== "Closed" && " 🕒"}
                        </span>
                        <span style={{ fontSize: 12, color: "#9CA3AF" }}>{new Date(b.createdAt).toLocaleDateString("ru-RU")}</span>
                      </div>
                    ))}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 20px", fontSize: 13, color: "#6B7280" }}>
                      <span>Показано {(currentPage - 1) * itemsPerPage + 1}–{Math.min(currentPage * itemsPerPage, displayedBugs.length)} из {displayedBugs.length} багов</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span>Строк на странице</span>
                        <select value={itemsPerPage} onChange={e => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }} style={{ padding: "4px 8px", borderRadius: 4, border: "1px solid #E5E7EB", outline: "none" }}>
                          <option value="8">8</option>
                          <option value="15">15</option>
                          <option value="25">25</option>
                        </select>
                        <div style={{ display: "flex", gap: 4 }}>
                          <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} style={{ width: 28, height: 28, borderRadius: 4, border: "1px solid #E5E7EB", background: "#FFF", cursor: currentPage === 1 ? "not-allowed" : "pointer", opacity: currentPage === 1 ? 0.5 : 1 }}>&lt;</button>
                          <button style={{ width: 28, height: 28, borderRadius: 4, border: "1px solid #F97316", background: "#FFF7ED", color: "#F97316", fontWeight: "600" }}>{currentPage}</button>
                          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} style={{ width: 28, height: 28, borderRadius: 4, border: "1px solid #E5E7EB", background: "#FFF", cursor: currentPage === totalPages ? "not-allowed" : "pointer", opacity: currentPage === totalPages ? 0.5 : 1 }}>&gt;</button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {view === "ticket" && activeBug && (
            <>
              <div className="page-head">
                <div className="title-wrap">
                  <h1>{activeBug.title}</h1>
                  <span className={`badge ${statusBadgeClass[activeBug.status]}`}>{statusToRu[activeBug.status]}</span>
                  <p className="subtitle">Создан {activeBug.authorEmail} · {new Date(activeBug.createdAt).toLocaleString("ru-RU")}</p>
                </div>
                <div className="ticket-actions">
                  {!activeProject?.closedAt && activeBug.status === "Free" && activeProject?.myRole === "Developer" && <button className="btn-primary" onClick={takeTicket}>Взять в работу</button>}
                  {!activeProject?.closedAt && activeBug.status === "InProgress" && activeProject?.myRole === "Developer" && <button className="btn-primary" onClick={() => setModal("fix")}>Загрузить фикс</button>}
                  {!activeProject?.closedAt && activeBug.status === "InProgress" && activeProject?.myRole === "Developer" && <button className="btn-secondary" onClick={() => setModal("deadline")}>Запросить перенос</button>}
                  {!activeProject?.closedAt && activeBug.status === "UnderReview" && activeProject?.myRole === "Tester" && <button className="btn-secondary" style={{ color: '#DC2626', borderColor: '#FECACA' }} onClick={() => setModal("return")}>Вернуть на доработку</button>}
                  {!activeProject?.closedAt && activeBug.status !== "Closed" && activeProject?.myRole === "Tester" && <button className="btn-primary" onClick={() => setModal("close")}>Закрыть тикет</button>}
                </div>
              </div>

              <div className="ticket-grid">
                <div className="ticket-main">
                  <div className="card">
                    <h2>Описание</h2>
                    <pre style={{ background: "transparent", padding: 0, whiteSpace: "pre-wrap", fontFamily: "inherit" }}>{activeBug.description}</pre>
                  </div>

                  {ticketDetails?.fixes && ticketDetails.fixes.length > 0 && (
                    <div className="card">
                      <h2>Фиксы <span className="count">{ticketDetails.fixes.length}</span></h2>
                      {ticketDetails.fixes.map(f => (
                        <div key={f.id} style={{ borderBottom: "1px solid #E5E7EB", padding: "12px 0" }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <div>
                              <div style={{ fontSize: 14 }}><strong>Коммит:</strong> {f.commitHash}</div>
                              <div className="muted" style={{ fontSize: 13 }}>{f.description}</div>
                              <div className="muted" style={{ fontSize: 12 }}>Автор: {f.authorEmail} · Статус: {f.status}</div>
                            </div>
                            {f.status === "Pending" && activeBug.status === "UnderReview" && activeProject?.myRole === "Tester" && (
                              <div style={{ display: "flex", gap: 8 }}>
                                <button className="btn-secondary" onClick={() => { setActiveFixId(f.id); setModal("rejectFix"); setRejectReason(""); }}>
                                  Отклонить
                                </button>
                                <button className="btn-primary" onClick={() => handleReviewFix(f.id, "Accepted")}>Принять</button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="card">
                    <h2>Комментарии <span className="count">{comments.length}</span></h2>
                    {comments.length === 0 ? (
                      <p className="muted">Пока никто не комментировал</p>
                    ) : (
                      <div className="comments">
                        {comments.map(c => (
                          <div key={c.id} className="comment">
                            <div className="avatar avatar-sm">{c.authorEmail[0].toUpperCase()}</div>
                            <div className="comment-body">
                              <div className="comment-head">
                                <strong>{c.authorEmail}</strong>
                                <span className="dot">·</span>
                                <span className="muted">{new Date(c.createdAt).toLocaleString("ru-RU")}</span>
                              </div>
                              <p>{c.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <form onSubmit={submitComment} style={{ marginTop: 16, display: "flex", gap: 8 }}>
                      <input value={commentText} onChange={e => setCommentText(e.target.value)} placeholder="Оставьте комментарий..." style={{ flex: 1, padding: "10px 12px", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 14, outline: "none" }} />
                      <button type="submit" className="btn-primary" disabled={!commentText.trim()}>Отправить</button>
                    </form>
                  </div>
                </div>

                <aside className="ticket-side">
                  <div className="card">
                    <h2>Метаданные</h2>
                    <p><strong>Приоритет:</strong> {priorityToRu[activeBug.priority]}</p>
                    <p><strong>Дедлайн:</strong> {new Date(activeBug.deadline).toLocaleDateString("ru-RU")}</p>
                    <p><strong>Исполнители:</strong> {activeBug.assigneeEmails?.length ? activeBug.assigneeEmails.join(", ") : "не назначены"}</p>
                    <p className="muted">ID: {activeBug.id.slice(0, 8)}...</p>
                  </div>

                  <div className="card" style={{ marginTop: 16 }}>
                    <h2>История изменений</h2>
                    <div className="history-timeline">
                      <div className="history-event">
                        <div className="history-dot grey"></div>
                        <div className="history-text">Создан тикет</div>
                        <div className="history-time">{new Date(activeBug.createdAt).toLocaleString("ru-RU")}</div>
                      </div>
                      {activeBug.assigneeEmails?.length > 0 && (
                        <div className="history-event">
                          <div className="history-dot orange"></div>
                          <div className="history-text">{activeBug.assigneeEmails[0].split('@')[0]} взял в работу</div>
                          <div className="history-time">В работе</div>
                        </div>
                      )}
                      {ticketDetails?.fixes?.map(f => (
                        <div className="history-event" key={f.id}>
                          <div className="history-dot grey"></div>
                          <div className="history-text">Загружен фикс: {f.commitHash.slice(0, 7)}</div>
                          <div className="history-time">{new Date(f.createdAt).toLocaleString("ru-RU")}</div>
                        </div>
                      ))}
                      {activeBug.status === "Closed" && (
                        <div className="history-event">
                          <div className="history-dot orange"></div>
                          <div className="history-text">Тикет закрыт</div>
                          <div className="history-time">{new Date(activeBug.closedAt || Date.now()).toLocaleString("ru-RU")}</div>
                        </div>
                      )}
                    </div>
                  </div>
                </aside>
              </div>
            </>
          )}

          {view === "projects" && (
            <>
              <div className="page-head">
                <div className="title-wrap"><h1>Список ПО</h1><span className="badge-count">{projects.length} проектов</span></div>
                <p className="subtitle">Управляйте проектами и отслеживайте ошибки в одном месте.</p>
                <button className="btn-primary" onClick={() => setView("createProject")}><img src="/icons/plus.svg" alt="" /> Загрузить ПО</button>
              </div>

              <div style={{ marginBottom: 20, borderBottom: "1px solid #E5E7EB", display: "flex", gap: 24 }}>
                <button onClick={() => setProjectTab("active")} style={{ background: "none", border: "none", padding: "0 0 12px 0", fontSize: 14, fontWeight: 500, color: projectTab === "active" ? "#F97316" : "#6B7280", borderBottom: projectTab === "active" ? "2px solid #F97316" : "2px solid transparent", cursor: "pointer" }}>Активные</button>
                <button onClick={() => setProjectTab("archive")} style={{ background: "none", border: "none", padding: "0 0 12px 0", fontSize: 14, fontWeight: 500, color: projectTab === "archive" ? "#F97316" : "#6B7280", borderBottom: projectTab === "archive" ? "2px solid #F97316" : "2px solid transparent", cursor: "pointer" }}>Архив</button>
              </div>

              {loading && <p className="muted">Загрузка...</p>}
              {!loading && displayedProjects.length === 0 && (
                <div className="empty-state">
                  <img src="/icons/folder.svg" alt="" />
                  <h3>{projectTab === "active" ? "Активных проектов нет" : "Архив пуст"}</h3>
                  <p>{projectTab === "active" ? "Загрузите первый проект, чтобы начать" : "Здесь будут проекты с истекшим сроком"}</p>
                  {projectTab === "active" && <button className="btn-primary" onClick={() => setView("createProject")}>Загрузить ПО</button>}
                </div>
              )}
              <div className="grid">
                {displayedProjects.map(p => (
                  <div key={p.id} className="card" style={{ opacity: p.closedAt ? 0.6 : 1 }}>
                    <div className="card-head">
                      <div className="card-icon"><img src="/icons/folder.svg" alt="" /></div>
                      <h3 className="card-title">{p.name}</h3>
                      <div className="card-type"><img src="/icons/git.svg" alt="" /> Git</div>
                    </div>
                    <p className="card-desc">{p.description}</p>
                    <div className="card-date">Создан {new Date(p.createdAt).toLocaleString("ru-RU")}</div>
                    <div className="card-stats">
                      <div className="stats-head"><span>Активные баги</span><strong>{p.open + p.progress + p.review}</strong></div>
                      <div className="stats-grid">
                        <div className="stat stat-red"><span>Открыт</span><strong>{p.open}</strong></div>
                        <div className="stat stat-blue"><span>В работе</span><strong>{p.progress}</strong></div>
                        <div className="stat stat-yellow"><span>На проверке</span><strong>{p.review}</strong></div>
                        <div className="stat stat-green"><span>Закрыт</span><strong>{p.closed}</strong></div>
                      </div>
                    </div>
                    <button className="card-btn" onClick={() => openProject(p)}>Открыть проект <img src="/icons/arrow-right.svg" alt="" /></button>
                  </div>
                ))}
              </div>
            </>
          )}

          {view === "team" && (
            <>
              <div className="page-head">
                <div className="title-wrap"><h1>Команда</h1></div>
                <p className="subtitle">Управление участниками проектов</p>
              </div>

              <div className="card" style={{ marginBottom: 24 }}>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ fontWeight: 600, fontSize: 14, marginBottom: 8, display: "block" }}>Выберите проект:</label>
                  <select 
                    onChange={(e) => openTeam(projects.find(p => p.id === e.target.value))}
                    value={activeProject?.id || ""}
                    style={{ width: "100%", maxWidth: 300, padding: "10px 12px", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 14 }}
                  >
                    <option value="" disabled>-- Выберите проект --</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                {activeProject && (
                  <>
                    <h2 style={{ marginTop: 24, marginBottom: 16 }}>Участники проекта "{activeProject.name}"</h2>
                    {loading ? (
                      <p className="muted">Загрузка...</p>
                    ) : teamMembers.length === 0 ? (
                      <p className="muted">В этом проекте нет участников.</p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        {teamMembers.map(m => {
                          let roleText = "Участник";
                          let roleColor = "#4B5563";
                          let roleBg = "#F3F4F6";

                          if (m.role === "Developer") {
                            roleText = "Разработчик";
                            roleColor = "#1E40AF";
                            roleBg = "#DBEAFE";
                          } else if (m.role === "Tester") {
                            roleText = "Тестировщик";
                            roleColor = "#92400E";
                            roleBg = "#FEF3C7";
                          }

                          return (
                            <div key={m.userId} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: 12, border: "1px solid #E5E7EB", borderRadius: 8 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div className="avatar" style={{ background: "#E5E7EB", color: "#4B5563" }}>
                                  {(m.name[0] || "") + (m.surname[0] || "")}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 600 }}>{m.name} {m.surname} {m.email === userEmail && "(Вы)"}</div>
                                  <div className="muted" style={{ fontSize: 12 }}>{m.email}</div>
                                </div>
                              </div>
                              <div>
                                <span className="badge" style={{ background: roleBg, color: roleColor, padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 500 }}>
                                  {roleText}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>

              {activeProject && (
                <div className="card" style={{ marginTop: 24 }}>
                  <h2>Пригласить участника</h2>
                  <p className="muted" style={{ marginBottom: 16, fontSize: 13 }}>Введите email пользователя, чтобы добавить его в проект.</p>
                  <form onSubmit={submitInvite} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input type="email" required placeholder="email@example.com" value={inviteForm.email} onChange={e => setInviteForm({ ...inviteForm, email: e.target.value })} style={{ flex: 1, minWidth: 240, padding: "10px 12px", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 14, outline: "none" }} />
                    <select value={inviteForm.role} onChange={e => setInviteForm({ ...inviteForm, role: e.target.value })} style={{ padding: "10px 12px", border: "1px solid #E5E7EB", borderRadius: 8, fontSize: 14, background: "#FFF" }}>
                      <option value="Tester">Тестировщик</option>
                      <option value="Developer">Разработчик</option>
                    </select>
                    <button type="submit" className="btn-primary">Пригласить</button>
                  </form>
                  {inviteError && <div className="alert-error" style={{ marginTop: 12 }}>{inviteError}</div>}
                  {inviteSuccess && <div style={{ marginTop: 12, background: "#DCFCE7", color: "#166534", padding: "10px 14px", borderRadius: 8, fontSize: 13 }}>{inviteSuccess}</div>}
                </div>
              )}
            </>
          )}

          {view === "reports" && (() => {
            const events = [
              ...notifications.map(n => ({
                id: n.id, date: new Date(n.createdAt), text: n.message,
                type: n.type, isRead: n.isRead
              })),
              ...allBugs.map(b => ({
                id: "created-" + b.id, date: new Date(b.createdAt), text: `Создан тикет: "${b.title}"`, type: "TicketCreated"
              })),
              ...allBugs.filter(b => b.closedAt).map(b => ({
                id: "closed-" + b.id, date: new Date(b.closedAt), text: `Тикет закрыт: "${b.title}"`, type: "TicketClosed"
              }))
            ].sort((a, b) => b.date - a.date);

            const filteredEvents = events.filter(e => 
              e.text.toLowerCase().includes(reportSearchQuery.toLowerCase())
            );

            return (
              <>
                <div className="page-head">
                  <div className="title-wrap"><h1>Отчёты</h1></div>
                  <p className="subtitle">История действий и событий в системе</p>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                  <div className="search-box" style={{ width: 400, background: "#FFF", border: "1px solid #E5E7EB", borderRadius: 8, padding: "0 16px", height: 40 }}>
                    <img src="/icons/search.svg" alt="" style={{ width: 18, height: 18, opacity: 0.4 }} />
                    <input 
                      placeholder="Поиск по действиям или тикетам..." 
                      value={reportSearchQuery} 
                      onChange={e => setReportSearchQuery(e.target.value)} 
                      style={{ border: "none", outline: "none", width: "100%", fontSize: 14, marginLeft: 10 }} 
                    />
                  </div>
                  {reportSearchQuery && (
                    <button onClick={() => setReportSearchQuery("")} style={{ background: "none", border: "none", color: "#F97316", fontSize: 13, cursor: "pointer" }}>
                      ✕ Сбросить поиск
                    </button>
                  )}
                </div>

                <div className="card">
                  {filteredEvents.length === 0 ? (
                    <div style={{ padding: "40px 0", textAlign: "center" }}>
                      <p className="muted">По запросу "{reportSearchQuery}" ничего не найдено.</p>
                    </div>
                  ) : (
                    <div className="history-timeline">
                      {filteredEvents.map((e, index) => (
                        <div key={e.id + index} className="history-event">
                          <div className={`history-dot ${e.isRead || e.isRead === undefined ? 'grey' : 'orange'}`}></div>
                          <div className="history-text">{e.text}</div>
                          <div className="history-time">{e.date.toLocaleDateString("ru-RU")} в {e.date.toLocaleTimeString("ru-RU", { hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            );
          })()}

          {view === "overview" && (
            <>
              <div className="page-head">
                <div className="title-wrap"><h1>Обзор</h1></div>
                <p className="subtitle">Сводная статистика по всем проектам</p>
              </div>
              <div className="grid" style={{ gridTemplateColumns: "repeat(4, 1fr)", marginBottom: 24 }}>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">Всего проектов</span>
                  <strong style={{ fontSize: 32, marginTop: 8 }}>{projects.length}</strong>
                </div>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">Активные баги</span>
                  <strong style={{ fontSize: 32, marginTop: 8, color: "#F97316" }}>{projects.reduce((s, p) => s + p.open + p.progress + p.review, 0)}</strong>
                </div>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">На проверке</span>
                  <strong style={{ fontSize: 32, marginTop: 8, color: "#EAB308" }}>{projects.reduce((s, p) => s + p.review, 0)}</strong>
                </div>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">Закрыто</span>
                  <strong style={{ fontSize: 32, marginTop: 8, color: "#22C55E" }}>{projects.reduce((s, p) => s + p.closed, 0)}</strong>
                </div>
              </div>
            </>
          )}

          {view === "createProject" && (
            <div className="page-create">
              <div className="page-head"><h1>Загрузить ПО</h1><p className="subtitle">Добавьте новый проект</p></div>
              <form className="create-form" onSubmit={submitProject}>
                <h2>Детали проекта</h2>
                <p className="required-note">* Обязательные поля</p>
                <div className="field">
                  <label>Название ПО *</label>
                  <input className={projectErrors.name ? "error" : ""} value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} placeholder="3-100 символов" />
                  {projectErrors.name && <div className="error-msg">{projectErrors.name}</div>}
                </div>
                <div className="field">
                  <label>Описание *</label>
                  <textarea rows={4} className={projectErrors.description ? "error" : ""} value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} placeholder="10-1000 символов" />
                  {projectErrors.description && <div className="error-msg">{projectErrors.description}</div>}
                </div>
                <div className="field">
                  <label>Ссылка на репозиторий *</label>
                  <input className={projectErrors.linkToRepo ? "error" : ""} value={projectForm.linkToRepo} onChange={e => setProjectForm({ ...projectForm, linkToRepo: e.target.value })} placeholder="https://github.com/..." />
                  {projectErrors.linkToRepo && <div className="error-msg">{projectErrors.linkToRepo}</div>}
                  <p className="hint">GitHub, GitLab, Bitbucket или Gitverse</p>
                </div>
                <div className="form-actions">
                  <button type="button" className="btn-secondary" onClick={() => setView("projects")}>Отмена</button>
                  <button type="submit" className="btn-primary">Загрузить ПО</button>
                </div>
              </form>
            </div>
          )}

          {view === "create" && (
            <div className="page-create">
              <div className="page-head"><h1>Создать тикет</h1><p className="subtitle">Опишите проблему</p></div>
              <form className="create-form" onSubmit={submitTicket}>
                <h2>Детали обращения</h2>
                <p className="required-note">* Обязательные поля</p>
                <div className="field">
                  <label>Заголовок *</label>
                  <input className={ticketErrors.title ? "error" : ""} value={ticketForm.title} onChange={e => setTicketForm({ ...ticketForm, title: e.target.value })} placeholder="5-200 символов" />
                  {ticketErrors.title && <div className="error-msg">{ticketErrors.title}</div>}
                </div>
                <div className="field">
                  <label>Описание *</label>
                  <textarea rows={5} className={ticketErrors.description ? "error" : ""} value={ticketForm.description} onChange={e => setTicketForm({ ...ticketForm, description: e.target.value })} placeholder="Фактический / ожидаемый результат" />
                  {ticketErrors.description && <div className="error-msg">{ticketErrors.description}</div>}
                </div>
                <div className="field">
                  <label>Шаги воспроизведения *</label>
                  <textarea rows={4} className={ticketErrors.steps ? "error" : ""} value={ticketForm.steps} onChange={e => setTicketForm({ ...ticketForm, steps: e.target.value })} placeholder="1. ...&#10;2. ..." />
                  {ticketErrors.steps && <div className="error-msg">{ticketErrors.steps}</div>}
                </div>
                <div className="field">
                  <label>Приоритет *</label>
                  <select className={ticketErrors.priority ? "error" : ""} value={ticketForm.priority} onChange={e => setTicketForm({ ...ticketForm, priority: e.target.value })}>
                    <option value="">Выберите приоритет</option>
                    <option value="Критический">Критический</option>
                    <option value="Высокий">Высокий</option>
                    <option value="Средний">Средний</option>
                    <option value="Низкий">Низкий</option>
                  </select>
                  {ticketErrors.priority && <div className="error-msg">{ticketErrors.priority}</div>}
                </div>
                <div className="field">
                  <label>Дедлайн *</label>
                  <input type="date" className={ticketErrors.deadline ? "error" : ""} value={ticketForm.deadline} onChange={e => setTicketForm({ ...ticketForm, deadline: e.target.value })} min={new Date().toISOString().slice(0, 10)} />
                  {ticketErrors.deadline && <div className="error-msg">{ticketErrors.deadline}</div>}
                </div>
                <div className="form-actions">
                  <button type="button" className="btn-secondary" onClick={() => setView("bugs")}>Отмена</button>
                  <button type="submit" className="btn-primary">Создать тикет</button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>

      {modal === "fix" && activeBug && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
              <h2>Загрузить фикс</h2>
              <p className="modal-subtitle">{activeBug.title}</p>
            </div>
            <form onSubmit={submitFix}>
              <div className="modal-body">
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Хэш коммита *</label>
                  <input value={fixForm.commitHash} onChange={e => setFixForm({ ...fixForm, commitHash: e.target.value })} placeholder="например, a1b2c3d" />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Описание *</label>
                  <textarea rows={4} value={fixForm.description} onChange={e => setFixForm({ ...fixForm, description: e.target.value })} placeholder="Что исправлено и как проверить" />
                </div>
                {fixError && <div className="alert-error" style={{ marginTop: 0 }}>{fixError}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-grey" onClick={() => setModal(null)}>Отмена</button>
                <button type="submit" className="btn-primary">Отправить на проверку</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === "deadline" && activeBug && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
              <h2>Запрос переноса дедлайна</h2>
              <p className="modal-subtitle">{activeBug.title}</p>
            </div>
            <form onSubmit={submitDeadlineRequest}>
              <div className="modal-body">
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Новая дата *</label>
                  <input type="date" value={deadlineForm.deadline} onChange={e => setDeadlineForm({ ...deadlineForm, deadline: e.target.value })} min={new Date().toISOString().slice(0, 10)} />
                  <p className="hint" style={{ marginTop: 6 }}>Текущий: {new Date(activeBug.deadline).toLocaleDateString("ru-RU")}</p>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Причина *</label>
                  <textarea rows={4} value={deadlineForm.reason} onChange={e => setDeadlineForm({ ...deadlineForm, reason: e.target.value })} placeholder="Почему нужно больше времени" />
                </div>
                {deadlineError && <div className="alert-error" style={{ marginTop: 0 }}>{deadlineError}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-grey" onClick={() => setModal(null)}>Отмена</button>
                <button type="submit" className="btn-primary">Отправить запрос</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === "close" && activeBug && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
              <h2>Закрыть тикет</h2>
              <p className="modal-subtitle">{activeBug.title}</p>
            </div>
            <form onSubmit={submitCloseTicket}>
              <div className="modal-body">
                <p className="muted" style={{ fontSize: 14, marginBottom: 12 }}>Укажите релиз, в который включено проверенное исправление.</p>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Версия релиза</label>
                  <input value={releaseVersion} onChange={e => setReleaseVersion(e.target.value)} placeholder="v1.0.4" />
                </div>
                <label className="checkbox-row">
                  <input type="checkbox" checked={notifyUsers} onChange={e => setNotifyUsers(e.target.checked)} />
                  Уведомить участников
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-grey" onClick={() => setModal(null)}>Отмена</button>
                <button type="submit" className="btn-green">Закрыть тикет</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === "return" && activeBug && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
              <h2>Вернуть на доработку</h2>
              <p className="modal-subtitle">{activeBug.title}</p>
            </div>
            <form onSubmit={submitReturnTicket}>
              <div className="modal-body">
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Причина</label>
                  <select value={returnReason} onChange={e => setReturnReason(e.target.value)}>
                    <option value="Баг воспроизводится">Баг воспроизводится</option>
                    <option value="Неполное исправление">Неполное исправление</option>
                  </select>
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Комментарий</label>
                  <textarea rows={4} value={returnComment} onChange={e => setReturnComment(e.target.value)} placeholder="Опишите, что нужно исправить" />
                </div>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Новый исполнитель</label>
                  <select value={returnAssignee} onChange={e => setReturnAssignee(e.target.value)}>
                    <option value="">Не выбран</option>
                    {teamMembers.filter(m => m.role === "Developer").map(m => (
                      <option key={m.userId} value={m.email}>{m.name} {m.surname}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-grey" onClick={() => setModal(null)}>Отмена</button>
                <button type="submit" className="btn-red">Вернуть</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {modal === "rejectFix" && activeBug && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
              <h2>Отклонить фикс</h2>
              <p className="modal-subtitle">{activeBug.title}</p>
            </div>
            <form onSubmit={submitRejectFix}>
              <div className="modal-body">
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Причина отклонения *</label>
                  <p className="hint">Объясните разработчику, что нужно исправить</p>
                  <textarea rows={4} value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Например: при повторном нажатии ошибка возвращается..." />
                </div>
                {rejectError && <div className="alert-error" style={{ marginTop: 0 }}>{rejectError}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-grey" onClick={() => setModal(null)}>Отмена</button>
                <button type="submit" className="btn-red">Отклонить фикс</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
