import { useState } from "react";

const initialProjects = [
  { id: 1, title: "База знаний", desc: "Внутренняя документация", updated: "05.11.2026, 10:42", type: "Git", icon: "folder.svg", open: 2, progress: 1, review: 1, closed: 5 },
];

export default function App() {
  const [view, setView] = useState("projects");
  const [activeProject, setActiveProject] = useState(null);
  
  const [projects, setProjects] = useState(initialProjects);
  const [bugs, setBugs] = useState([
    { id: "BUG-1042", title: "Ошибка авторизации", status: "В работе", priority: "Высокий", author: "Гейвус Данил" }
  ]);
  const [tab, setTab] = useState("Все");

  const [form, setForm] = useState({ title: "", description: "", steps: "", priority: "" });
  const [errors, setErrors] = useState({});

  const [projectForm, setProjectForm] = useState({ title: "", desc: "", type: "", url: "" });
  const [projectErrors, setProjectErrors] = useState({});

  function handleCreateSubmit(e) {
    e.preventDefault();
    const newErrors = {};
    if (form.title.length < 5 || form.title.length > 200) newErrors.title = "Введите заголовок — от 5 до 200 символов";
    if (form.description.length < 10 || form.description.length > 10000) newErrors.description = "Введите описание — от 10 до 10000 символов";
    if (form.steps.length < 10 || form.steps.length > 5000) newErrors.steps = "Введите шаги — от 10 до 5000 символов";
    if (!form.priority) newErrors.priority = "Выберите приоритет";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const newBug = {
      id: `BUG-${1000 + bugs.length + 43}`,
      title: form.title,
      status: "Открыт",
      priority: form.priority,
      author: "Гейвус Данил"
    };

    setBugs([newBug, ...bugs]);
    setForm({ title: "", description: "", steps: "", priority: "" });
    setErrors({});
    setView("bugs");
  }

  function handleCreateProjectSubmit(e) {
    e.preventDefault();
    const newErrors = {};
    if (projectForm.title.length < 3 || projectForm.title.length > 100) newErrors.title = "Введите название — от 3 до 100 символов";
    if (projectForm.desc.length < 10 || projectForm.desc.length > 1000) newErrors.desc = "Введите описание — от 10 до 1000 символов";
    if (!projectForm.type) newErrors.type = "Выберите тип";
    if (projectForm.type === "Git" && !projectForm.url.startsWith("http")) newErrors.url = "Введите корректную ссылку на репозиторий";

    if (Object.keys(newErrors).length > 0) {
      setProjectErrors(newErrors);
      return;
    }

    const newProject = {
      id: projects.length + 1,
      title: projectForm.title,
      desc: projectForm.desc,
      updated: `${new Date().toLocaleDateString("ru-RU")}, ${new Date().toLocaleTimeString("ru-RU", { hour: '2-digit', minute: '2-digit' })}`,
      type: projectForm.type,
      icon: "folder.svg",
      open: 0,
      progress: 0,
      review: 0,
      closed: 0
    };

    setProjects([newProject, ...projects]);
    setProjectForm({ title: "", desc: "", type: "", url: "" });
    setProjectErrors({});
    setView("projects");
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/icons/logo.svg" alt="" className="brand-icon" />
          <span>BugTrack</span>
        </div>

        <div className="section-title">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav className="nav">
          <a className="nav-item"><img src="/icons/grid.svg" alt="" /> Обзор</a>
          <a className={`nav-item ${view === "projects" ? "active" : ""}`} onClick={() => setView("projects")}>
            <img src="/icons/folder.svg" alt="" /> Список ПО <span className="nav-count">{projects.length}</span>
          </a>
          <a className="nav-item"><img src="/icons/bug.svg" alt="" /> Все баги</a>
          <a className="nav-item"><img src="/icons/users.svg" alt="" /> Команда</a>
          <a className="nav-item"><img src="/icons/chart.svg" alt="" /> Отчёты</a>
        </nav>

        <div className="sidebar-bottom">
          <nav className="nav">
            <a className="nav-item"><img src="/icons/settings.svg" alt="" /> Настройки</a>
            <a className="nav-item"><img src="/icons/help.svg" alt="" /> Помощь</a>
          </nav>
        </div>
      </aside>

      <div className="content">
        <header className="topbar">
          <div className="crumbs">
            <span>Рабочее пространство</span>
            <span className="sep">›</span>
            {view === "projects" && <span className="current">Список ПО</span>}
            {view === "createProject" && (
              <>
                <span onClick={() => setView("projects")} style={{ cursor: "pointer" }}>Список ПО</span>
                <span className="sep">›</span>
                <span className="current">Загрузить ПО</span>
              </>
            )}
            {view === "bugs" && (
              <>
                <span onClick={() => setView("projects")} style={{ cursor: "pointer" }}>Список ПО</span>
                <span className="sep">›</span>
                <span className="current">{activeProject?.title || "Проект"}</span>
              </>
            )}
            {view === "create" && (
              <>
                <span onClick={() => setView("bugs")} style={{ cursor: "pointer" }}>{activeProject?.title || "Проект"}</span>
                <span className="sep">›</span>
                <span className="current">Создать тикет</span>
              </>
            )}
          </div>
          <div className="topbar-right">
            <button className="icon-btn"><img src="/icons/bell.svg" alt="" /></button>
            <div className="profile">
              <div className="avatar">ГД</div>
              <div className="profile-info">
                <div className="name">Гейвус Данил</div>
                <div className="role">Тестировщик</div>
              </div>
              <img src="/icons/chevron-down.svg" alt="" className="chevron" />
            </div>
          </div>
        </header>

        <main className="main">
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

              <div className="toolbar">
                <div className="search-box">
                  <img src="/icons/search.svg" alt="" />
                  <input placeholder="Поиск по названию или описанию" />
                </div>
                <button className="sort-btn">
                  Сначала обновлённые <img src="/icons/sort.svg" alt="" />
                </button>
              </div>

              <div className="grid">
                {projects.map((p) => (
                  <div key={p.id} className="card">
                    <div className="card-head">
                      <div className="card-icon"><img src={`/icons/${p.icon}`} alt="" /></div>
                      <h3 className="card-title">{p.title}</h3>
                      <div className="card-type"><img src={`/icons/${p.type.toLowerCase()}.svg`} alt="" /> {p.type}</div>
                    </div>
                    <p className="card-desc">{p.desc}</p>
                    <div className="card-date">Обновлено {p.updated}</div>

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

                    <button className="card-btn" onClick={() => { setActiveProject(p); setView("bugs"); }}>
                      Открыть проект <img src="/icons/arrow-right.svg" alt="" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="footer">
                <span>Показано {projects.length} из {projects.length} проектов</span>
                <span className="footer-hint"><img src="/icons/info.svg" alt="" /> Активные баги — все, кроме закрытых</span>
              </div>
            </>
          )}

          {view === "createProject" && (
            <div className="page-create">
              <div className="page-head">
                <h1>Загрузить ПО</h1>
                <p className="subtitle">Добавьте новый проект в рабочее пространство</p>
              </div>

              <form className="create-form" onSubmit={handleCreateProjectSubmit}>
                <h2>Детали проекта</h2>
                <p className="required-note">* Обязательные поля</p>

                <div className="field">
                  <label>Название ПО *</label>
                  <p className="hint">Кратко назовите проект</p>
                  <input 
                    className={projectErrors.title ? "error" : ""}
                    value={projectForm.title} 
                    onChange={e => setProjectForm({ ...projectForm, title: e.target.value })} 
                    placeholder="3-100 символов" 
                  />
                  {projectErrors.title && <div className="error-msg">{projectErrors.title}</div>}
                  <div className="counter">{projectForm.title.length} / 100</div>
                </div>

                <div className="field">
                  <label>Описание *</label>
                  <p className="hint">Опишите назначение проекта</p>
                  <textarea 
                    rows={4}
                    className={projectErrors.desc ? "error" : ""}
                    value={projectForm.desc} 
                    onChange={e => setProjectForm({ ...projectForm, desc: e.target.value })} 
                    placeholder="10-1000 символов" 
                  />
                  {projectErrors.desc && <div className="error-msg">{projectErrors.desc}</div>}
                  <div className="counter">{projectForm.desc.length} / 1000</div>
                </div>

                <div className="field">
                  <label>Тип загрузки *</label>
                  <p className="hint">Выберите источник данных</p>
                  <select 
                    className={projectErrors.type ? "error" : ""}
                    value={projectForm.type} 
                    onChange={e => setProjectForm({ ...projectForm, type: e.target.value })}
                  >
                    <option value="">Выберите тип</option>
                    <option value="Git">Git</option>
                    <option value="ZIP">ZIP</option>
                  </select>
                  {projectErrors.type && <div className="error-msg">{projectErrors.type}</div>}
                </div>

                {projectForm.type === "Git" && (
                  <div className="field">
                    <label>Ссылка на репозиторий *</label>
                    <p className="hint">Укажите URL Git-репозитория</p>
                    <input 
                      className={projectErrors.url ? "error" : ""}
                      value={projectForm.url} 
                      onChange={e => setProjectForm({ ...projectForm, url: e.target.value })} 
                      placeholder="https://github.com/..." 
                    />
                    {projectErrors.url && <div className="error-msg">{projectErrors.url}</div>}
                  </div>
                )}

                <div className="form-actions">
                  <button type="button" className="btn-secondary" onClick={() => setView("projects")}>Отмена</button>
                  <button type="submit" className="btn-primary">Загрузить ПО</button>
                </div>
              </form>
            </div>
          )}

          {view === "bugs" && (
            <>
              <div className="page-head">
                <div className="title-wrap">
                  <h1>Список багов</h1>
                  <span className="badge-count">{bugs.length} багов</span>
                </div>
                <button className="btn-primary" onClick={() => setView("create")}>
                  <img src="/icons/plus.svg" alt="" /> Создать тикет
                </button>
              </div>

              <div className="toolbar">
                <div className="tabs">
                  {["Все", "Открытые", "В работе", "На проверке"].map(t => {
                    const statusMatch = t === "Открытые" ? "Открыт" : t;
                    const count = t === "Все" ? bugs.length : bugs.filter(b => b.status === statusMatch).length;
                    return (
                      <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>
                        {t} <span className="tab-count">{count}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="filters">
                  <div className="search-box" style={{ width: "240px" }}>
                    <img src="/icons/search.svg" alt="" />
                    <input placeholder="Поиск по ID или названию" />
                  </div>
                  <button className="filter-btn"><img src="/icons/filter.svg" alt="" /> Статус</button>
                  <button className="filter-btn"><img src="/icons/filter.svg" alt="" /> Приоритет</button>
                  <button className="filter-btn"><img src="/icons/filter.svg" alt="" /> Исполнитель</button>
                </div>
              </div>

              {bugs.length === 0 ? (
                <div className="empty-state">
                  <img src="/icons/bug.svg" alt="" />
                  <h3>Багов пока нет</h3>
                  <p>Создайте первый тикет в этом проекте</p>
                  <button className="btn-primary" onClick={() => setView("create")}>Создать тикет</button>
                </div>
              ) : (
                <div className="table">
                  <div className="table-head">
                    <span>ID</span>
                    <span>Заголовок</span>
                    <span>Статус</span>
                    <span>Приоритет</span>
                    <span>Исполнитель</span>
                  </div>
                  {bugs.map(b => (
                    <div key={b.id} className="table-row">
                      <span className="cell-id">{b.id}</span>
                      <span className="cell-title">{b.title}</span>
                      <span>
                        <span className={`stat ${b.status === "Открыт" ? "stat-red" : b.status === "В работе" ? "stat-blue" : "stat-green"}`} style={{ padding: "4px 8px", borderRadius: "6px" }}>
                          {b.status}
                        </span>
                      </span>
                      <span className="cell-muted">{b.priority}</span>
                      <span className="cell-user"><div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>ГД</div> {b.author}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {view === "create" && (
            <div className="page-create">
              <div className="page-head">
                <h1>Создать тикет</h1>
                <p className="subtitle">Опишите проблему</p>
              </div>

              <form className="create-form" onSubmit={handleCreateSubmit}>
                <h2>Детали обращения</h2>
                <p className="required-note">* Обязательные поля</p>

                <div className="field">
                  <label>Заголовок *</label>
                  <p className="hint">Кратко опишите проблему</p>
                  <input 
                    className={errors.title ? "error" : ""}
                    value={form.title} 
                    onChange={e => setForm({...form, title: e.target.value})} 
                    placeholder="5-200 символов" 
                  />
                  {errors.title && <div className="error-msg">{errors.title}</div>}
                  <div className="counter">{form.title.length} / 200</div>
                </div>

                <div className="field">
                  <label>Описание *</label>
                  <p className="hint">Фактический результат / Ожидаемый результат</p>
                  <textarea 
                    rows={5}
                    className={errors.description ? "error" : ""}
                    value={form.description} 
                    onChange={e => setForm({...form, description: e.target.value})} 
                    placeholder="10-10000 символов" 
                  />
                  {errors.description && <div className="error-msg">{errors.description}</div>}
                  <div className="counter">{form.description.length} / 10000</div>
                </div>

                <div className="field">
                  <label>Шаги воспроизведения *</label>
                  <p className="hint">Опишите по порядку, как воспроизвести проблему</p>
                  <textarea 
                    rows={4}
                    className={errors.steps ? "error" : ""}
                    value={form.steps} 
                    onChange={e => setForm({...form, steps: e.target.value})} 
                    placeholder="10-5000 символов" 
                  />
                  {errors.steps && <div className="error-msg">{errors.steps}</div>}
                  <div className="counter">{form.steps.length} / 5000</div>
                </div>

                <div className="field">
                  <label>Приоритет *</label>
                  <p className="hint">Выберите приоритет</p>
                  <select 
                    className={errors.priority ? "error" : ""}
                    value={form.priority} 
                    onChange={e => setForm({...form, priority: e.target.value})}
                  >
                    <option value="">Выберите приоритет</option>
                    <option value="Критический">Критический</option>
                    <option value="Высокий">Высокий</option>
                    <option value="Средний">Средний</option>
                    <option value="Низкий">Низкий</option>
                  </select>
                  {errors.priority && <div className="error-msg">{errors.priority}</div>}
                </div>

                <div className="field">
                  <label>Вложения</label>
                  <p className="hint">Необязательно · PNG, JPG, PDF, TXT, LOG · до 10 МБ</p>
                  <div className="dropzone">
                    <img src="/icons/download.svg" alt="" />
                    <p>Перетащите файлы сюда или выберите файлы</p>
                  </div>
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
    </div>
  );
}