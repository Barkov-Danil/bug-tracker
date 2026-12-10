import { useState } from "react";
import { api, setTokens } from "./api";

export default function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", surname: "", name: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    
    try {
      let res;
      if (mode === "register") {
        res = await api.register(form);
        localStorage.setItem("user_name", form.name);
        localStorage.setItem("user_surname", form.surname);
        localStorage.setItem("user_email", form.email);
      } else {
        res = await api.login(form.email, form.password);
        localStorage.setItem("user_email", form.email);
      }
      
      if (!res || !res.accessToken) {
        throw new Error("Ошибка сервера: не получен токен авторизации. Проверьте консоль.");
      }

      setTokens(res.accessToken, res.refreshToken);
      onLogin();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <img src="/icons/logo.svg" alt="" className="brand-icon" />
          <span>BugTrack</span>
        </div>
        <h1>{mode === "login" ? "Вход" : "Регистрация"}</h1>

        {mode === "register" && (
          <>
            <div className="field">
              <label>Фамилия</label>
              <input required value={form.surname} onChange={(e) => setForm({ ...form, surname: e.target.value })} />
            </div>
            <div className="field">
              <label>Имя</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
          </>
        )}

        <div className="field">
          <label>Email</label>
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>

        <div className="field">
          <label>Пароль</label>
          <input type="password" required minLength={mode === "register" ? 8 : undefined} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          {mode === "register" && <p className="hint">Мин. 8 символов, только англ. буквы и цифры</p>}
        </div>

        {error && <div className="alert-error">{error}</div>}

        <button type="submit" className="btn-primary login-submit" disabled={loading}>
          {loading ? "Подождите..." : mode === "login" ? "Войти" : "Зарегистрироваться"}
        </button>

        <button 
          type="button" 
          className="link-btn" 
          onClick={() => { 
            setMode(mode === "login" ? "register" : "login"); 
            setError(""); 
          }}
        >
          {mode === "login" ? "Нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"}
        </button>
      </form>
    </div>
  );
}