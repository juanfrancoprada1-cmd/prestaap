import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Iniciar sesión — PrestApp" },
      { name: "description", content: "Accede a tu cuenta de PrestApp para gestionar tus préstamos." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

type Mode = "email" | "username" | "guest";
type Kind = "signin" | "signup";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USER_RE = /^[a-zA-Z0-9_]{3,20}$/;
const SYNTHETIC_DOMAIN = "@username.prestapp.local";

function usernameToEmail(u: string) {
  return `${u.toLowerCase()}${SYNTHETIC_DOMAIN}`;
}

function useLastAttempt(identifier: string) {
  const [locked, setLocked] = useState(false);
  const [checking, setChecking] = useState(false);
  const check = async (id: string) => {
    setChecking(true);
    try {
      const { data } = await supabase.rpc("check_login_rate_limit", { _id: id });
      // @ts-expect-error rpc typing
      setLocked(!!data?.blocked);
      // @ts-expect-error rpc typing
      return !!data?.blocked;
    } finally { setChecking(false); }
  };
  return { locked, checking, check };
}

function AuthPage() {
  const [mode, setMode] = useState<Mode>("email");
  const [kind, setKind] = useState<Kind>("signin");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: "err" | "ok" | "info"; text: string } | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const identifier = mode === "email" ? email.trim() : username.trim();
  const rate = useLastAttempt(identifier);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) window.location.replace("/prestapp.html");
    })();
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) window.location.replace("/prestapp.html");
    });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  const emailInvalid = useMemo(() => email.length > 0 && !EMAIL_RE.test(email), [email]);
  const userInvalid = useMemo(() => username.length > 0 && !USER_RE.test(username), [username]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (mode === "email" && !EMAIL_RE.test(email)) { setMsg({ type: "err", text: "Correo con formato inválido" }); return; }
    if (mode === "username" && !USER_RE.test(username)) { setMsg({ type: "err", text: "Usuario: 3–20 letras, números o _" }); return; }
    if (password.length < 6) { setMsg({ type: "err", text: "Contraseña de al menos 6 caracteres" }); return; }

    if (kind === "signin") {
      const blocked = await rate.check(identifier);
      if (blocked) { setMsg({ type: "err", text: "Demasiados intentos fallidos. Espera 15 minutos." }); return; }
    }

    setLoading(true);
    try {
      if (mode === "email") {
        if (kind === "signup") {
          const { error } = await supabase.auth.signUp({
            email, password,
            options: { emailRedirectTo: `${window.location.origin}/prestapp.html` },
          });
          if (error) throw error;
          // Con auto-confirm activo, entra directo
          const { error: e2 } = await supabase.auth.signInWithPassword({ email, password });
          if (e2) { setMsg({ type: "ok", text: "Cuenta creada. Ya puedes iniciar sesión." }); setKind("signin"); }
        } else {
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          await supabase.rpc("record_login_attempt", { _id: email, _ok: !error });
          if (error) throw new Error("Credenciales inválidas");
        }
      } else if (mode === "username") {
        const handle = username.toLowerCase();
        if (kind === "signup") {
          const { data: avail } = await supabase.rpc("username_available", { _username: handle });
          if (!avail) { setMsg({ type: "err", text: "Ese usuario ya está en uso" }); setLoading(false); return; }
          const synth = usernameToEmail(handle);
          const { error } = await supabase.auth.signUp({
            email: synth, password,
            options: { data: { username: handle, display_name: `@${handle}` } },
          });
          if (error) throw error;
          const { error: e2 } = await supabase.auth.signInWithPassword({ email: synth, password });
          if (e2) throw e2;
        } else {
          const { data: synth } = await supabase.rpc("email_for_username", { _username: handle });
          if (!synth) {
            await supabase.rpc("record_login_attempt", { _id: handle, _ok: false });
            throw new Error("Credenciales inválidas");
          }
          const { error } = await supabase.auth.signInWithPassword({ email: synth as string, password });
          await supabase.rpc("record_login_attempt", { _id: handle, _ok: !error });
          if (error) throw new Error("Credenciales inválidas");
        }
      }
    } catch (err: unknown) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error desconocido" });
    } finally { setLoading(false); }
  }

  async function handleGoogle() {
    setLoading(true); setMsg(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
    } catch (err: unknown) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "No se pudo iniciar con Google" });
      setLoading(false);
    }
  }

  function handleGuest() {
    try { localStorage.setItem("prestapp_guest", "1"); } catch { /* ignore */ }
    window.location.replace("/prestapp.html?guest=1");
  }

  async function submitForgot(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_RE.test(forgotEmail)) { setMsg({ type: "err", text: "Correo con formato inválido" }); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setMsg({ type: "ok", text: "Si el correo existe, recibirás un enlace de recuperación." });
      setForgotOpen(false);
    } catch (err: unknown) {
      // Mensaje genérico igualmente para no revelar existencia
      setMsg({ type: "ok", text: "Si el correo existe, recibirás un enlace de recuperación." });
      setForgotOpen(false);
      void err;
    } finally { setLoading(false); }
  }

  const showContextualForgot = mode === "email" && kind === "signin" && email.length > 0 && !emailInvalid && password.length === 0;

  return (
    <div className="auth-wrap">
      <style>{`
        :root{--bg:#0a0c10;--surf:#111318;--card:#181c24;--bdr:#252b38;--acc:#00e5a0;--acc2:#00b8ff;--warn:#ff5c5c;--txt:#e8edf5;--mut:#6b7a99;}
        html,body{margin:0;background:var(--bg);color:var(--txt);font-family:'JetBrains Mono',ui-monospace,monospace;}
        .auth-wrap{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse 60% 40% at 80% 10%,#00e5a015,transparent 60%),radial-gradient(ellipse 50% 30% at 10% 80%,#00b8ff10,transparent 60%),var(--bg);}
        .auth-card{width:100%;max-width:400px;background:var(--card);border:1px solid var(--bdr);border-radius:18px;padding:26px 22px;box-shadow:0 20px 60px #00000060;}
        .auth-logo{font-family:'Syne',sans-serif;font-size:2.1rem;font-weight:800;text-align:center;line-height:1;margin-bottom:4px;}
        .auth-logo span{color:var(--acc);}
        .auth-sub{text-align:center;color:var(--mut);font-size:.62rem;letter-spacing:.14em;text-transform:uppercase;margin-bottom:18px;}
        .mode-tabs{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px;margin-bottom:14px;}
        .mtab{padding:9px 6px;border-radius:8px;border:1px solid var(--bdr);background:var(--surf);color:var(--mut);font-family:inherit;font-size:.62rem;font-weight:700;cursor:pointer;text-transform:uppercase;letter-spacing:.06em;transition:all .2s;}
        .mtab.on{background:linear-gradient(135deg,#00e5a020,#00b8ff15);border-color:var(--acc);color:var(--acc);}
        .kind-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:14px;}
        .ktab{padding:8px;border-radius:7px;border:1px solid var(--bdr);background:transparent;color:var(--mut);font-family:inherit;font-size:.64rem;font-weight:600;cursor:pointer;text-transform:uppercase;letter-spacing:.05em;}
        .ktab.on{border-color:var(--acc2);color:var(--acc2);}
        .field{margin-bottom:10px;}
        .lbl{display:block;font-size:.58rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--mut);margin-bottom:5px;}
        .inp{width:100%;background:var(--surf);border:1px solid var(--bdr);border-radius:9px;color:var(--txt);font-family:inherit;font-size:.86rem;padding:11px 12px;outline:none;transition:border-color .2s;}
        .inp:focus{border-color:var(--acc);}
        .inp.err{border-color:var(--warn);}
        .inp.pfx{padding-left:26px;}
        .iw{position:relative;}
        .pfx{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--acc);font-weight:700;font-size:.9rem;}
        .eye{position:absolute;right:8px;top:50%;transform:translateY(-50%);background:transparent;border:none;color:var(--mut);cursor:pointer;padding:6px;}
        .eye svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2;}
        .err-inline{font-size:.6rem;color:var(--warn);margin-top:4px;}
        .btn{width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#0a0c10;font-family:inherit;font-size:.76rem;font-weight:800;cursor:pointer;letter-spacing:.08em;text-transform:uppercase;margin-top:4px;}
        .btn:disabled{opacity:.5;cursor:not-allowed;}
        .btn.gh{background:var(--surf);color:var(--txt);border:1px solid var(--bdr);display:flex;align-items:center;justify-content:center;gap:8px;margin-top:8px;}
        .btn.gh:hover:not(:disabled){border-color:var(--acc2);}
        .btn.guest{background:transparent;border:1px dashed var(--bdr);color:var(--mut);margin-top:8px;}
        .btn.guest:hover:not(:disabled){border-color:var(--acc);color:var(--acc);}
        .link{background:none;border:none;color:var(--acc2);cursor:pointer;font-family:inherit;font-size:.66rem;padding:0;text-decoration:underline;}
        .link.ctx{display:block;margin-top:4px;font-size:.64rem;text-align:right;}
        .link.small{font-size:.62rem;}
        .sep{display:flex;align-items:center;gap:10px;margin:14px 0 6px;color:var(--mut);font-size:.58rem;letter-spacing:.14em;text-transform:uppercase;}
        .sep::before,.sep::after{content:'';flex:1;height:1px;background:var(--bdr);}
        .msg{margin-top:12px;padding:9px 11px;border-radius:8px;font-size:.68rem;line-height:1.4;}
        .msg.err{background:#3b1414;color:#ffb0b0;border:1px solid #ff5c5c40;}
        .msg.ok{background:#0f2b1e;color:#95f0c8;border:1px solid #00e5a040;}
        .msg.info{background:#0f1f2b;color:#a2d8ff;border:1px solid #00b8ff40;}
        .switch-row{margin-top:12px;text-align:center;font-size:.66rem;color:var(--mut);}
        .modal-bg{position:fixed;inset:0;background:#000c;backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px;z-index:100;}
        .modal-card{background:var(--card);border:1px solid var(--bdr);border-radius:14px;padding:22px;max-width:360px;width:100%;}
        .modal-title{font-family:'Syne',sans-serif;font-size:.95rem;font-weight:800;margin-bottom:6px;}
        .modal-body{font-size:.72rem;color:var(--mut);line-height:1.5;margin-bottom:14px;}
        .modal-acts{display:flex;gap:8px;margin-top:14px;}
      `}</style>
      <div className="auth-card">
        <div className="auth-logo">Prest<span>App</span></div>
        <div className="auth-sub">Gestión de Préstamos</div>

        <div className="mode-tabs">
          <button type="button" className={`mtab ${mode === "email" ? "on" : ""}`} onClick={() => { setMode("email"); setMsg(null); }}>Correo</button>
          <button type="button" className={`mtab ${mode === "username" ? "on" : ""}`} onClick={() => { setMode("username"); setMsg(null); }}>@usuario</button>
          <button type="button" className={`mtab ${mode === "guest" ? "on" : ""}`} onClick={() => { setMode("guest"); setMsg(null); }}>Invitado</button>
        </div>

        {mode === "guest" ? (
          <>
            <div className="msg info" style={{ marginTop: 0 }}>
              Entra sin cuenta. Los datos se guardan solo en este dispositivo.
              Podrás crear una cuenta después y subirlos a la nube.
            </div>
            <button className="btn guest" onClick={handleGuest}>Continuar como invitado →</button>
          </>
        ) : (
          <>
            <div className="kind-tabs">
              <button type="button" className={`ktab ${kind === "signin" ? "on" : ""}`} onClick={() => { setKind("signin"); setMsg(null); }}>Entrar</button>
              <button type="button" className={`ktab ${kind === "signup" ? "on" : ""}`} onClick={() => { setKind("signup"); setMsg(null); }}>Crear cuenta</button>
            </div>

            <form onSubmit={handleSubmit}>
              {mode === "email" ? (
                <div className="field">
                  <label className="lbl">Correo</label>
                  <input className={`inp ${emailInvalid ? "err" : ""}`} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
                  {emailInvalid && <div className="err-inline">Formato inválido</div>}
                </div>
              ) : (
                <div className="field">
                  <label className="lbl">Usuario</label>
                  <div className="iw">
                    <span className="pfx">@</span>
                    <input className={`inp pfx ${userInvalid ? "err" : ""}`} type="text" required autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))} placeholder="tu_usuario" />
                  </div>
                  {userInvalid && <div className="err-inline">3–20 letras, números o _</div>}
                </div>
              )}

              <div className="field">
                <label className="lbl">Contraseña</label>
                <div className="iw">
                  <input className="inp" style={{ paddingRight: 38 }} type={showPw ? "text" : "password"} required minLength={6} autoComplete={kind === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
                  <button type="button" className="eye" onClick={() => setShowPw(v => !v)} aria-label={showPw ? "Ocultar" : "Mostrar"}>
                    {showPw ? (
                      <svg viewBox="0 0 24 24"><path d="M17.94 17.94A10.06 10.06 0 0 1 12 20c-7 0-11-8-11-8a19.8 19.8 0 0 1 4.16-5.17M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a19.7 19.7 0 0 1-2.16 3.19M1 1l22 22M9.88 9.88a3 3 0 0 0 4.24 4.24"/></svg>
                    ) : (
                      <svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    )}
                  </button>
                </div>
                {showContextualForgot && (
                  <button type="button" className="link ctx" onClick={() => { setForgotEmail(email); setForgotOpen(true); }}>
                    ¿Olvidaste tu contraseña?
                  </button>
                )}
              </div>

              <button className="btn" type="submit" disabled={loading}>
                {loading ? "..." : kind === "signin" ? "Iniciar sesión" : "Crear cuenta"}
              </button>

              {mode === "email" && kind === "signin" && !showContextualForgot && (
                <div style={{ textAlign: "center", marginTop: 10 }}>
                  <button type="button" className="link small" onClick={() => { setForgotEmail(email); setForgotOpen(true); }}>
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
              )}
            </form>

            <div className="sep">o</div>
            <button type="button" className="btn gh" onClick={handleGoogle} disabled={loading}>
              <svg width="16" height="16" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Continuar con Google
            </button>

            <div className="switch-row">
              {mode === "email" ? (
                <button type="button" className="link" onClick={() => { setMode("username"); setMsg(null); }}>¿Prefieres usar un @usuario?</button>
              ) : (
                <button type="button" className="link" onClick={() => { setMode("email"); setMsg(null); }}>¿Prefieres usar tu correo?</button>
              )}
            </div>
          </>
        )}

        {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
      </div>

      {forgotOpen && (
        <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) setForgotOpen(false); }}>
          <div className="modal-card">
            <div className="modal-title">Recuperar contraseña</div>
            <div className="modal-body">Te enviaremos un enlace a tu correo para crear una nueva contraseña.</div>
            <form onSubmit={submitForgot}>
              <input className="inp" type="email" required value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="tu@correo.com" />
              <div className="modal-acts">
                <button type="button" className="btn gh" style={{ flex: 1 }} onClick={() => setForgotOpen(false)}>Cancelar</button>
                <button type="submit" className="btn" style={{ flex: 1 }} disabled={loading}>Enviar enlace</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
