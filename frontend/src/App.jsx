import { useEffect, useState } from "react";
import Login from "./Login";
import { api, isLoggedIn, setToken } from "./api";

const statusToRu = { Free: "Открыт", InProgress: "В работе", UnderReview: "На проверке", Closed: "Закрыт" };
const priorityToRu = { Low: "Низкий", Mid: "Средний", High: "Высокий", Critical: "Критический" };
const priorityToBack = { "Низкий": "Low", "Средний": "Mid", "Высокий": "High", "Критический": "Critical" };
const statusBadgeClass = { Free: "stat-red", InProgress: "stat-blue", UnderReview: "stat-yellow", Closed: "stat-green" };

export default function App() {
  const [authed, setAuthed] = useState(isLoggedIn());
  const [view, setView] = useState("projects");
  const [activeProject, setActiveProject] = useState(null);
  const [activeBug, setActiveBug] = useState(null);
  const [projects, setProjects] = useState([]);
  const [allBugs, setAllBugs] = useState([]);
  const [bugs, setBugs] = useState([]);
  
  const [tab, setTab] = useState("Все");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);

  const [ticketForm, setTicketForm] = useState({ title: "", description: "", steps: "", priority: "", deadline: "" });
  const [ticketErrors, setTicketErrors] = useState({});
  const [projectForm, setProjectForm] = useState({ name: "", description: "", linkToRepo: "" });
  const [projectErrors, setProjectErrors] = useState({});
  const [fixForm, setFixForm] = useState({ commitHash: "", description: "" });
  const [fixError, setFixError] = useState("");

  const userName = localStorage.getItem("user_name") || "Гейвус";
  const userSurname = localStorage.getItem("user_surname") || "Данил";
  const initials = (userName[0] || "") + (userSurname[0] || "");
  const userEmail = localStorage.getItem("user_email") || "test@test.com";

  useEffect(() => {
    if (authed) loadAllData();
  }, [authed]);

  async function loadAllData() {
    setLoading(true);
    setError("");
    try {
      const data = await api.getProjects();
      const withStats = await Promise.all(
        data.map(async (p) => {
          try {
            const tickets = await api.getTickets(p.id);
            return {
              ...p,
              open: tickets.filter((t) => t.status === "Free").length,
              progress: tickets.filter((t) => t.status === "InProgress").length,
              review: tickets.filter((t) => t.status === "UnderReview").length,
              closed: tickets.filter((t) => t.status === "Closed").length,
            };
          } catch {
            return { ...p, open: 0, progress: 0, review: 0, closed: 0 };
          }
        })
      );
      setProjects(withStats);
      
      const allFetchedTickets = [];
      for (const p of data) {
        try {
          const t = await api.getTickets(p.id);
          t.forEach(ticket => allFetchedTickets.push({ ...ticket, projectName: p.name, projectId: p.id }));
        } catch {}
      }
      setAllBugs(allFetchedTickets);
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
      setView("bugs");
      setTab("Все");
      setSearchQuery("");
      setFilterStatus("");
      setFilterPriority("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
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
    } catch (err) {
      setError(err.message);
    }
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
    } catch (err) {
      setError(err.message);
    }
  }

  async function takeTicket(b) {
    try {
      const updated = await api.takeTicket(b.id);
      setBugs((prev) => prev.map((x) => (x.id === b.id ? { ...x, ...updated } : x)));
      if (activeBug?.id === b.id) setActiveBug({ ...activeBug, ...updated });
      await loadAllData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitFix(e) {
    e.preventDefault();
    setFixError("");
    if (!fixForm.commitHash.trim()) return setFixError("Укажите хэш коммита");
    if (fixForm.description.length < 10) return setFixError("Описание от 10 символов");
    try {
      await api.createFix(activeBug.id, fixForm);
      const tickets = await api.getTickets(activeProject.id);
      setBugs(tickets);
      const updated = tickets.find((t) => t.id === activeBug.id);
      if (updated) setActiveBug(updated);
      setFixForm({ commitHash: "", description: "" });
      setModal(null);
      await loadAllData();
    } catch (err) {
      setFixError(err.message);
    }
  }

  function logout() {
    setToken(null);
    localStorage.clear();
    setAuthed(false);
    setProjects([]);
    setBugs([]);
    setView("projects");
  }

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  const activeCount = bugs.filter(b => b.status !== 'Closed').length;
  const closedCount = bugs.filter(b => b.status === 'Closed').length;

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
          <a className="nav-item"><img src="/icons/chart.svg" alt="" /> Отчёты</a>
        </nav>

        <div className="sidebar-bottom">
          <nav className="nav">
            <a className="nav-item"><img src="/icons/settings.svg" alt="" /> Настройки</a>
            <a className="nav-item"><img src="/icons/help.svg" alt="" /> Помощь</a>
            <a className="nav-item" onClick={logout} style={{ cursor: "pointer", color: "#DC2626", fontWeight: "500" }}>
               Выйти
            </a>
          </nav>
        </div>
      </aside>

      <div className="content">
        <header className="topbar">
          <div className="crumbs">
            <span>Список ПО</span>
            <span className="sep">›</span>
            {view === "bugs" && <span className="current">{activeProject?.name}</span>}
            {view === "projects" && <span className="current">Список ПО</span>}
            {view === "createProject" && (
              <>
                <span onClick={() => setView("projects")} style={{ cursor: "pointer" }}>Список ПО</span>
                <span className="sep">›</span>
                <span className="current">Загрузить ПО</span>
              </>
            )}
            {view === "create" && (
              <>
                <span onClick={() => setView("bugs")} style={{ cursor: "pointer" }}>{activeProject?.name}</span>
                <span className="sep">›</span>
                <span className="current">Создать тикет</span>
              </>
            )}
            {view === "ticket" && (
              <>
                <span onClick={() => setView("bugs")} style={{ cursor: "pointer" }}>{activeProject?.name}</span>
                <span className="sep">›</span>
                <span className="current">Тикет</span>
              </>
            )}
          </div>
          <div className="topbar-right">
            <button className="icon-btn">
              <img src="/icons/bell.svg" alt="" />
            </button>
            <div className="profile">
              <div className="avatar">{initials || "Я"}</div>
              <div className="profile-info">
                <div className="name">{userName} {userSurname}</div>
                <div className="role">Тестировщик</div>
              </div>
              <img src="/icons/chevron-down.svg" alt="" className="chevron" />
            </div>
          </div>
        </header>

        <main className="main">
          {error && (
            <div className="alert-error" style={{ marginBottom: 16 }}>
              {error}
              <button style={{ marginLeft: 12, color: "#991B1B", textDecoration: "underline" }} onClick={() => setError("")}>
                Закрыть
              </button>
            </div>
          )}

          {view === "bugs" && (
            <>
              <div className="page-head" style={{ marginBottom: 24, alignItems: "flex-start" }}>
                <div>
                  <div className="title-wrap" style={{ marginBottom: 6 }}>
                    <h1 style={{ fontSize: 26, fontWeight: 700 }}>Список багов</h1>
                    <span className="badge-count" style={{ fontSize: 13, padding: '4px 10px' }}>{bugs.length} багов</span>
                  </div>
                  <p className="subtitle" style={{ fontSize: 14, color: '#6B7280', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <img src="/icons/folder.svg" alt="" style={{ width: 16, height: 16, opacity: 0.6 }} />
                    {activeProject?.name} · {activeCount} активных · {closedCount} закрытых
                  </p>
                </div>
                <button className="btn-primary" onClick={() => setView("create")} style={{ padding: '10px 16px', fontSize: 14 }}>
                  <img src="/icons/plus.svg" alt="" style={{ width: 16, height: 16 }} /> Создать тикет
                </button>
              </div>

              <div className="tabs" style={{ marginBottom: 20, borderBottom: '1px solid #E5E7EB', gap: 24, paddingBottom: 0, background: 'transparent', border: 'none', padding: 0 }}>
                {["Все", "Открытые", "В работе", "На проверке"].map((t) => {
                  const map = { Открытые: "Free", "В работе": "InProgress", "На проверке": "UnderReview" };
                  const key = map[t];
                  const count = t === "Все" ? bugs.length : bugs.filter((b) => b.status === key).length;
                  return (
                    <button 
                      key={t} 
                      onClick={() => setTab(t)}
                      style={{
                        background: 'none', border: 'none', padding: '0 0 12px 0', fontSize: 14, fontWeight: 500,
                        color: tab === t ? '#F97316' : '#6B7280',
                        borderBottom: tab === t ? '2px solid #F97316' : '2px solid transparent',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8
                      }}
                    >
                      {t} <span style={{ background: '#F3F4F6', padding: '2px 8px', borderRadius: 10, fontSize: 12, color: tab === t ? '#F97316' : '#6B7280' }}>{count}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="search-box" style={{ width: 400, background: '#FFF', border: '1px solid #E5E7EB', borderRadius: 8, padding: '0 16px', height: 40 }}>
                    <img src="/icons/search.svg" alt="" style={{ width: 18, height: 18, opacity: 0.4 }} />
                    <input 
                      placeholder="Поиск по ID, названию или исполнителю" 
                      value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                      style={{ border: 'none', outline: 'none', width: '100%', fontSize: 14, marginLeft: 10 }} 
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#6B7280', fontSize: 13, cursor: 'pointer' }}>
                    Сначала обновлённые <img src="/icons/sort.svg" alt="" style={{ width: 16, height: 16, opacity: 0.6 }} />
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 8 }}>
                    <img src="/icons/filter.svg" alt="" style={{ width: 18, height: 18, opacity: 0.6 }} />
                  </button>
                  
                  <select 
                    value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
                    style={{
                      padding: '8px 12px', border: filterStatus ? '1px solid #F97316' : '1px solid #E5E7EB', 
                      borderRadius: 8, fontSize: 14, color: filterStatus ? '#F97316' : '#4B5563', 
                      outline: 'none', background: '#FFF', cursor: 'pointer'
                    }}
                  >
                    <option value="">Все статусы</option>
                    <option value="Free">Открытые</option>
                    <option value="InProgress">В работе</option>
                    <option value="UnderReview">На проверке</option>
                    <option value="Closed">Закрытые</option>
                  </select>

                  <select 
                    value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}
                    style={{
                      padding: '8px 12px', border: filterPriority ? '1px solid #F97316' : '1px solid #E5E7EB', 
                      borderRadius: 8, fontSize: 14, color: filterPriority ? '#F97316' : '#4B5563', 
                      outline: 'none', background: '#FFF', cursor: 'pointer'
                    }}
                  >
                    <option value="">Все приоритеты</option>
                    <option value="Critical">Критический</option>
                    <option value="High">Высокий</option>
                    <option value="Mid">Средний</option>
                    <option value="Low">Низкий</option>
                  </select>

                  <select style={{ padding: '8px 12px', border: '1px solid #E5E7EB', borderRadius: 8, fontSize: 14, color: '#4B5563', outline: 'none', background: '#FFF', cursor: 'pointer' }}>
                    <option value="">Все исполнители</option>
                  </select>

                  {(filterStatus || filterPriority || searchQuery) && (
                    <button 
                      onClick={() => { setFilterStatus(""); setFilterPriority(""); setSearchQuery(""); }}
                      style={{ background: 'none', border: 'none', color: '#F97316', fontSize: 13, cursor: 'pointer', marginLeft: 8, display: 'flex', alignItems: 'center', gap: 4 }}
                    >
                      ✕ Сбросить фильтры
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, fontSize: 13, color: '#6B7280' }}>
                <span>{filterStatus || filterPriority || searchQuery ? `Найдено ${displayedBugs.length} багов из ${bugs.length}` : `Все баги проекта · ${bugs.length}`}</span>
                {!filterStatus && !filterPriority && !searchQuery && <span>Сегодня, {new Date().toLocaleDateString('ru-RU')}</span>}
              </div>

              <div style={{ background: '#FFF', border: '1px solid #E5E7EB', borderRadius: 12, overflow: 'hidden' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr 130px 130px 180px 120px 120px', padding: '12px 20px', background: '#F9FAFB', borderBottom: '1px solid #E5E7EB', fontSize: 12, fontWeight: 600, color: '#6B7280' }}>
                  <span>ID</span>
                  <span>Заголовок</span>
                  <span>Статус</span>
                  <span>Приоритет</span>
                  <span>Исполнитель</span>
                  <span>Дедлайн</span>
                  <span>Обновлён ↓</span>
                </div>
                
                {displayedBugs.length === 0 ? (
                  <div style={{ padding: '80px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{ width: 80, height: 80, background: '#FFF7ED', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
                      <img src="/icons/bug.svg" alt="" style={{ width: 40, height: 40 }} />
                    </div>
                    <h3 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8, color: '#111827' }}>Багов пока нет</h3>
                    <p style={{ color: '#6B7280', fontSize: 15, marginBottom: 24, maxWidth: 400, lineHeight: 1.5 }}>
                      В проекте пока нет багов. Создайте первый тикет, чтобы команда могла отслеживать и исправлять ошибки.
                    </p>
                    <button className="btn-primary" onClick={() => setView("create")} style={{ padding: '10px 16px' }}>
                      <img src="/icons/plus.svg" alt="" /> Создать тикет
                    </button>
                  </div>
                ) : (
                  <>
                    {displayedBugs.map((b) => (
                      <div key={b.id} onClick={() => { setActiveBug(b); setView("ticket"); }} style={{ display: 'grid', gridTemplateColumns: '90px 1fr 130px 130px 180px 120px 120px', padding: '16px 20px', borderBottom: '1px solid #E5E7EB', alignItems: 'center', cursor: 'pointer' }}>
                        <span style={{ color: '#6B7280', fontSize: 13 }}>{b.id.slice(0, 8)}</span>
                        <span style={{ fontWeight: 500, fontSize: 14 }}>{b.title}</span>
                        <span>
                          <span className={`badge ${statusBadgeClass[b.status]}`} style={{ padding: '4px 8px', fontSize: 12 }}>{statusToRu[b.status]}</span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: b.priority === 'Critical' || b.priority === 'High' ? '#111827' : '#6B7280', fontSize: 13 }}>
                          {b.priority === 'Critical' && <span style={{ color: '#F97316' }}>↑↑</span>}
                          {b.priority === 'High' && <span style={{ color: '#F97316' }}>↑</span>}
                          {b.priority === 'Mid' && <span>—</span>}
                          {b.priority === 'Low' && <span style={{ color: '#9CA3AF' }}>↓</span>}
                          {priorityToRu[b.priority]}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                          {b.assigneeEmails && b.assigneeEmails.length > 0 ? (
                            <>
                              <div style={{ width: 24, height: 24, background: '#F3F4F6', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: '#4B5563' }}>
                                {b.assigneeEmails[0][0].toUpperCase()}
                              </div>
                              {b.assigneeEmails[0].split('@')[0]}
                            </>
                          ) : (
                            <span style={{ color: '#9CA3AF' }}>— Не назначен</span>
                          )}
                        </span>
                        <span style={{ fontSize: 13, color: new Date(b.deadline) < new Date() && b.status !== 'Closed' ? '#DC2626' : '#4B5563' }}>
                          {new Date(b.deadline).toLocaleDateString('ru-RU')}
                          {new Date(b.deadline) < new Date() && b.status !== 'Closed' && ' 🕒 Просрочен'}
                        </span>
                        <span style={{ fontSize: 12, color: '#9CA3AF' }}>
                          {new Date(b.createdAt).toLocaleDateString('ru-RU')}
                        </span>
                      </div>
                    ))}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 20px', fontSize: 13, color: '#6B7280' }}>
                      <span>Показано 1–{displayedBugs.length} из {displayedBugs.length} багов</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span>Строк на странице</span>
                        <select style={{ padding: '4px 8px', borderRadius: 4, border: '1px solid #E5E7EB', outline: 'none' }}><option>25</option><option>50</option></select>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button style={{ width: 28, height: 28, borderRadius: 4, border: '1px solid #F97316', background: '#FFF7ED', color: '#F97316', cursor: 'pointer' }}>1</button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {view === "overview" && (
            <>
              <div className="page-head">
                <div className="title-wrap">
                  <h1>Обзор</h1>
                </div>
                <p className="subtitle">Сводная статистика по всем проектам</p>
              </div>

              <div className="grid" style={{ gridTemplateColumns: "repeat(4, 1fr)", marginBottom: 24 }}>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">Всего проектов</span>
                  <strong style={{ fontSize: 32, marginTop: 8 }}>{projects.length}</strong>
                </div>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">Активные баги</span>
                  <strong style={{ fontSize: 32, marginTop: 8, color: "#F97316" }}>
                    {projects.reduce((sum, p) => sum + p.open + p.progress + p.review, 0)}
                  </strong>
                </div>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">На проверке</span>
                  <strong style={{ fontSize: 32, marginTop: 8, color: "#EAB308" }}>
                    {projects.reduce((sum, p) => sum + p.review, 0)}
                  </strong>
                </div>
                <div className="card" style={{ alignItems: "center", justifyContent: "center", padding: 32 }}>
                  <span className="muted">Закрыто</span>
                  <strong style={{ fontSize: 32, marginTop: 8, color: "#22C55E" }}>
                    {projects.reduce((sum, p) => sum + p.closed, 0)}
                  </strong>
                </div>
              </div>

              <h2 style={{ fontSize: 18, marginBottom: 16 }}>Последние баги</h2>
              {allBugs.length === 0 ? (
                <div className="empty-state">
                  <img src="/icons/bug.svg" alt="" />
                  <h3>Багов пока нет</h3>
                  <p>Создайте первый тикет в любом проекте</p>
                </div>
              ) : (
                <div className="table">
                  <div className="table-head" style={{ gridTemplateColumns: "1fr 140px 120px 150px" }}>
                    <span>Заголовок</span>
                    <span>Проект</span>
                    <span>Статус</span>
                    <span>Приоритет</span>
                  </div>
                  {allBugs.slice(0, 5).map(b => (
                    <div key={b.id} className="table-row" style={{ gridTemplateColumns: "1fr 140px 120px 150px" }}>
                      <span className="cell-title">{b.title}</span>
                      <span className="cell-muted">{b.projectName}</span>
                      <span>
                        <span className={`stat ${statusBadgeClass[b.status]}`} style={{ padding: "4px 8px", borderRadius: 6 }}>
                          {statusToRu[b.status]}
                        </span>
                      </span>
                      <span className="cell-muted">{priorityToRu[b.priority]}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {view === "all-bugs" && (
            <>
              <div className="page-head">
                <div className="title-wrap">
                  <h1>Все баги</h1>
                  <span className="badge-count">{allBugs.length} багов</span>
                </div>
              </div>
              {allBugs.length === 0 ? (
                <div className="empty-state">
                  <img src="/icons/bug.svg" alt="" />
                  <h3>Багов пока нет</h3>
                  <p>Создайте первый тикет в любом проекте</p>
                </div>
              ) : (
                <div className="table">
                  <div className="table-head" style={{ gridTemplateColumns: "1fr 150px 140px 120px" }}>
                    <span>Заголовок</span>
                    <span>Проект</span>
                    <span>Статус</span>
                    <span>Приоритет</span>
                  </div>
                  {allBugs.map(b => (
                    <div key={b.id} className="table-row" style={{ gridTemplateColumns: "1fr 150px 140px 120px" }}>
                      <span className="cell-title">{b.title}</span>
                      <span className="cell-muted">{b.projectName}</span>
                      <span>
                        <span className={`stat ${statusBadgeClass[b.status]}`} style={{ padding: "4px 8px", borderRadius: 6 }}>
                          {statusToRu[b.status]}
                        </span>
                      </span>
                      <span className="cell-muted">{priorityToRu[b.priority]}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {view === "team" && (
            <>
              <div className="page-head">
                <div className="title-wrap">
                  <h1>Команда</h1>
                </div>
                <p className="subtitle">Участники рабочего пространства</p>
              </div>
              <div className="grid">
                 <div className="card" style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
                    <div className="avatar" style={{ width: 48, height: 48, fontSize: 16 }}>{initials || "Я"}</div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 16 }}>{userName} {userSurname}</div>
                      <div className="muted" style={{ fontSize: 13 }}>{userEmail} · Администратор</div>
                    </div>
                 </div>
              </div>
            </>
          )}

          {view === "projects" && (
            <>
              <div className="page-head">
                <div className="title-wrap">
                  <h1>Список ПО</h1>
                  <span className="badge-count">{projects.length} проектов</span>
                </div>
                <p className="subtitle">Управляйте проектами и отслеживайте ошибки в одном месте.</p>
                <button className="btn-primary" onClick={() => setView("createProject")}>
                  <img src="/icons/plus.svg" alt="" /> Загрузить ПО
                </button>
              </div>

              {loading && <p className="muted">Загрузка...</p>}

              {!loading && projects.length === 0 && (
                <div className="empty-state">
                  <img src="/icons/folder.svg" alt="" />
                  <h3>Проектов пока нет</h3>
                  <p>Загрузите первый проект, чтобы начать</p>
                  <button className="btn-primary" onClick={() => setView("createProject")}>
                    Загрузить ПО
                  </button>
                </div>
              )}

              <div className="grid">
                {projects.map((p) => (
                  <div key={p.id} className="card">
                    <div className="card-head">
                      <div className="card-icon"><img src="/icons/folder.svg" alt="" /></div>
                      <h3 className="card-title">{p.name}</h3>
                      <div className="card-type"><img src="/icons/git.svg" alt="" /> Git</div>
                    </div>
                    <p className="card-desc">{p.description}</p>
                    <div className="card-date">Обновлено {new Date(p.createdAt).toLocaleString("ru-RU")}</div>

                    <div className="card-stats">
                      <div className="stats-head">
                        <span>Активные баги</span>
                        <strong>{p.open + p.progress + p.review}</strong>
                      </div>
                      <div className="stats-grid">
                        <div className="stat stat-red"><span>Открыт</span><strong>{p.open}</strong></div>
                        <div className="stat stat-blue"><span>В работе</span><strong>{p.progress}</strong></div>
                        <div className="stat stat-yellow"><span>На проверке</span><strong>{p.review}</strong></div>
                        <div className="stat stat-green"><span>Закрыт</span><strong>{p.closed}</strong></div>
                      </div>
                    </div>

                    <button className="card-btn" onClick={() => openProject(p)}>
                      Открыть проект <img src="/icons/arrow-right.svg" alt="" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {view === "createProject" && (
             <div className="page-create">
              <div className="page-head">
                <h1>Загрузить ПО</h1>
                <p className="subtitle">Добавьте новый проект</p>
              </div>

              <form className="create-form" onSubmit={submitProject}>
                <h2>Детали проекта</h2>
                <p className="required-note">* Обязательные поля</p>

                <div className="field">
                  <label>Название ПО *</label>
                  <input className={projectErrors.name ? "error" : ""} value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} placeholder="3-100 символов" />
                  {projectErrors.name && <div className="error-msg">{projectErrors.name}</div>}
                </div>

                <div className="field">
                  <label>Описание *</label>
                  <textarea rows={4} className={projectErrors.description ? "error" : ""} value={projectForm.description} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })} placeholder="10-1000 символов" />
                  {projectErrors.description && <div className="error-msg">{projectErrors.description}</div>}
                </div>

                <div className="field">
                  <label>Ссылка на репозиторий *</label>
                  <input className={projectErrors.linkToRepo ? "error" : ""} value={projectForm.linkToRepo} onChange={(e) => setProjectForm({ ...projectForm, linkToRepo: e.target.value })} placeholder="https://github.com/..." />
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

          {view === "ticket" && activeBug && (
            <>
              <div className="page-head">
                <div className="title-wrap">
                  <h1>{activeBug.title}</h1>
                  <span className="badge-count">{statusToRu[activeBug.status]}</span>
                  <p className="subtitle">Создан {activeBug.authorEmail} · {new Date(activeBug.createdAt).toLocaleString("ru-RU")}</p>
                </div>
                <div className="ticket-actions">
                  {activeBug.status === "Free" && (
                    <button className="btn-primary" onClick={() => takeTicket(activeBug)}>Взять в работу</button>
                  )}
                  {activeBug.status === "InProgress" && (
                    <button className="btn-primary" onClick={() => setModal("fix")}>Загрузить фикс</button>
                  )}
                  <button className="btn-secondary" onClick={() => alert("пока что не работает")}>Запрос переноса</button>
                </div>
              </div>

              <div className="ticket-grid">
                <div className="ticket-main">
                  <div className="card">
                    <h2>Описание</h2>
                    <pre style={{ background: "transparent", padding: 0, whiteSpace: "pre-wrap" }}>{activeBug.description}</pre>
                  </div>
                  <div className="card">
                    <h2>Метаданные</h2>
                    <p><strong>Приоритет:</strong> {priorityToRu[activeBug.priority]}</p>
                    <p><strong>Дедлайн:</strong> {new Date(activeBug.deadline).toLocaleDateString("ru-RU")}</p>
                    <p><strong>Исполнители:</strong> {activeBug.assigneeEmails?.length ? activeBug.assigneeEmails.join(", ") : "не назначены"}</p>
                  </div>
                </div>
                <aside className="ticket-side">
                  <div className="card">
                    <h2>Информация</h2>
                    <p className="muted">ID: {activeBug.id.slice(0, 8)}...</p>
                    <p className="muted">Автор: {activeBug.authorEmail}</p>
                  </div>
                </aside>
              </div>
            </>
          )}

          {view === "create" && (
            <div className="page-create">
              <div className="page-head">
                <h1>Создать тикет</h1>
                <p className="subtitle">Опишите проблему</p>
              </div>

              <form className="create-form" onSubmit={submitTicket}>
                <h2>Детали обращения</h2>
                <p className="required-note">* Обязательные поля</p>

                <div className="field">
                  <label>Заголовок *</label>
                  <input className={ticketErrors.title ? "error" : ""} value={ticketForm.title} onChange={(e) => setTicketForm({ ...ticketForm, title: e.target.value })} placeholder="5-200 символов" />
                  {ticketErrors.title && <div className="error-msg">{ticketErrors.title}</div>}
                </div>

                <div className="field">
                  <label>Описание *</label>
                  <textarea rows={5} className={ticketErrors.description ? "error" : ""} value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} placeholder="Фактический / ожидаемый результат" />
                  {ticketErrors.description && <div className="error-msg">{ticketErrors.description}</div>}
                </div>

                <div className="field">
                  <label>Шаги воспроизведения *</label>
                  <textarea rows={4} className={ticketErrors.steps ? "error" : ""} value={ticketForm.steps} onChange={(e) => setTicketForm({ ...ticketForm, steps: e.target.value })} placeholder="1. ...&#10;2. ..." />
                  {ticketErrors.steps && <div className="error-msg">{ticketErrors.steps}</div>}
                </div>

                <div className="field">
                  <label>Приоритет *</label>
                  <select className={ticketErrors.priority ? "error" : ""} value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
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
                  <input type="date" className={ticketErrors.deadline ? "error" : ""} value={ticketForm.deadline} onChange={(e) => setTicketForm({ ...ticketForm, deadline: e.target.value })} min={new Date().toISOString().slice(0, 10)} />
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
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(null)}>×</button>
            <h2>Загрузить фикс</h2>
            <p className="modal-subtitle">{activeBug.title}</p>

            <form onSubmit={submitFix}>
              <div className="field">
                <label>Хэш коммита *</label>
                <input value={fixForm.commitHash} onChange={(e) => setFixForm({ ...fixForm, commitHash: e.target.value })} placeholder="например, a1b2c3d" />
              </div>

              <div className="field">
                <label>Описание *</label>
                <textarea rows={4} value={fixForm.description} onChange={(e) => setFixForm({ ...fixForm, description: e.target.value })} placeholder="Что исправлено и как проверить" />
              </div>

              {fixError && <div className="alert-error">{fixError}</div>}

              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setModal(null)}>Отмена</button>
                <button type="submit" className="btn-primary">Отправить на проверку</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}