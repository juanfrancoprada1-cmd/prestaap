import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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

function AuthPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: "err" | "ok" | "info"; text: string } | null>(null);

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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/prestapp.html` },
        });
        if (error) throw error;
        setMsg({ type: "ok", text: "Cuenta creada. Revisa tu correo si se requiere confirmación." });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido";
      setMsg({ type: "err", text: message });
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setLoading(true);
    setMsg(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
      // If redirected the browser will navigate away; otherwise onAuthStateChange handles it.
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "No se pudo iniciar con Google";
      setMsg({ type: "err", text: message });
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <style>{`
        :root{--bg:#0a0c10;--surf:#111318;--card:#181c24;--bdr:#252b38;--acc:#00e5a0;--acc2:#00b8ff;--warn:#ff5c5c;--txt:#e8edf5;--mut:#6b7a99;}
        html,body{margin:0;background:var(--bg);color:var(--txt);font-family:'JetBrains Mono',ui-monospace,monospace;}
        .auth-wrap{min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse 60% 40% at 80% 10%,#00e5a015,transparent 60%),radial-gradient(ellipse 50% 30% at 10% 80%,#00b8ff10,transparent 60%),var(--bg);}
        .auth-card{width:100%;max-width:380px;background:var(--card);border:1px solid var(--bdr);border-radius:18px;padding:28px 22px;box-shadow:0 20px 60px #00000060;}
        .auth-logo{font-family:'Syne',sans-serif;font-size:2.2rem;font-weight:800;text-align:center;line-height:1;margin-bottom:6px;}
        .auth-logo span{color:var(--acc);}
        .auth-sub{text-align:center;color:var(--mut);font-size:.66rem;letter-spacing:.14em;text-transform:uppercase;margin-bottom:22px;}
        .auth-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:18px;}
        .auth-tab{padding:10px;border-radius:9px;border:1px solid var(--bdr);background:var(--surf);color:var(--mut);font-family:inherit;font-size:.72rem;font-weight:700;cursor:pointer;transition:all .2s;text-transform:uppercase;letter-spacing:.06em;}
        .auth-tab.on{background:linear-gradient(135deg,#00e5a020,#00b8ff15);border-color:var(--acc);color:var(--acc);}
        .auth-field{margin-bottom:12px;}
        .auth-label{display:block;font-size:.62rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--mut);margin-bottom:6px;}
        .auth-input{width:100%;background:var(--surf);border:1px solid var(--bdr);border-radius:9px;color:var(--txt);font-family:inherit;font-size:.86rem;padding:11px 12px;outline:none;transition:border-color .2s;}
        .auth-input:focus{border-color:var(--acc);}
        .auth-btn{width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,var(--acc),var(--acc2));color:#0a0c10;font-family:inherit;font-size:.78rem;font-weight:800;cursor:pointer;letter-spacing:.08em;text-transform:uppercase;margin-top:6px;transition:opacity .2s,transform .1s;}
        .auth-btn:disabled{opacity:.5;cursor:not-allowed;}
        .auth-btn:not(:disabled):active{transform:scale(.98);}
        .auth-gbtn{width:100%;padding:11px;border-radius:10px;border:1px solid var(--bdr);background:var(--surf);color:var(--txt);font-family:inherit;font-size:.76rem;font-weight:600;cursor:pointer;margin-top:10px;display:flex;align-items:center;justify-content:center;gap:8px;transition:border-color .2s,background .2s;}
        .auth-gbtn:hover:not(:disabled){border-color:var(--acc2);background:#0f1319;}
        .auth-gbtn:disabled{opacity:.5;cursor:not-allowed;}
        .auth-sep{display:flex;align-items:center;gap:10px;margin:16px 0 6px;color:var(--mut);font-size:.6rem;letter-spacing:.14em;text-transform:uppercase;}
        .auth-sep::before,.auth-sep::after{content:'';flex:1;height:1px;background:var(--bdr);}
        .auth-msg{margin-top:14px;padding:9px 11px;border-radius:8px;font-size:.7rem;line-height:1.4;}
        .auth-msg.err{background:#3b1414;color:#ffb0b0;border:1px solid #ff5c5c40;}
        .auth-msg.ok{background:#0f2b1e;color:#95f0c8;border:1px solid #00e5a040;}
        .auth-msg.info{background:#0f1f2b;color:#a2d8ff;border:1px solid #00b8ff40;}
      `}</style>
      <div className="auth-card">
        <div className="auth-logo">Prest<span>App</span></div>
        <div className="auth-sub">Gestión de Préstamos</div>
        <div className="auth-tabs">
          <button type="button" className={`auth-tab ${mode === "signin" ? "on" : ""}`} onClick={() => { setMode("signin"); setMsg(null); }}>Entrar</button>
          <button type="button" className={`auth-tab ${mode === "signup" ? "on" : ""}`} onClick={() => { setMode("signup"); setMsg(null); }}>Crear cuenta</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label className="auth-label">Correo</label>
            <input className="auth-input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
          </div>
          <div className="auth-field">
            <label className="auth-label">Contraseña</label>
            <input className="auth-input" type="password" required minLength={6} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <button className="auth-btn" type="submit" disabled={loading}>{loading ? "..." : mode === "signin" ? "Iniciar sesión" : "Crear cuenta"}</button>
        </form>
        <div className="auth-sep">o</div>
        <button type="button" className="auth-gbtn" onClick={handleGoogle} disabled={loading}>
          <svg width="16" height="16" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
          Continuar con Google
        </button>
        {msg && <div className={`auth-msg ${msg.type}`}>{msg.text}</div>}
      </div>
    </div>
  );
}
