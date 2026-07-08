import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nueva contraseña — PrestApp" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ type: "err" | "ok"; text: string } | null>(null);

  useEffect(() => {
    // El link de recovery pone tokens en el hash y Supabase los procesa
    const hash = window.location.hash;
    if (hash.includes("type=recovery") || hash.includes("access_token")) {
      // Supabase detecta la sesión de recovery automáticamente vía detectSessionInUrl
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (password.length < 6) { setMsg({ type: "err", text: "Mínimo 6 caracteres" }); return; }
    if (password !== confirm) { setMsg({ type: "err", text: "Las contraseñas no coinciden" }); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMsg({ type: "ok", text: "Contraseña actualizada. Redirigiendo…" });
      setTimeout(() => window.location.replace("/prestapp.html"), 1200);
    } catch (err: unknown) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally { setLoading(false); }
  }

  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#0a0c10", color: "#e8edf5", fontFamily: "'JetBrains Mono',ui-monospace,monospace" }}>
      <style>{`
        .rc{width:100%;max-width:380px;background:#181c24;border:1px solid #252b38;border-radius:18px;padding:26px 22px;}
        .rc h1{font-family:'Syne',sans-serif;font-size:1.4rem;font-weight:800;margin:0 0 4px;text-align:center;}
        .rc p{color:#6b7a99;font-size:.7rem;margin:0 0 18px;text-align:center;}
        .rf{margin-bottom:12px;}
        .rl{font-size:.6rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#6b7a99;margin-bottom:5px;display:block;}
        .ri{width:100%;background:#111318;border:1px solid #252b38;border-radius:9px;color:#e8edf5;font-family:inherit;font-size:.86rem;padding:11px 12px;outline:none;}
        .ri:focus{border-color:#00e5a0;}
        .rb{width:100%;padding:12px;border-radius:10px;border:none;background:linear-gradient(135deg,#00e5a0,#00b8ff);color:#0a0c10;font-weight:800;font-family:inherit;letter-spacing:.08em;text-transform:uppercase;font-size:.76rem;cursor:pointer;margin-top:6px;}
        .rb:disabled{opacity:.5;}
        .rm{margin-top:12px;padding:9px 11px;border-radius:8px;font-size:.68rem;}
        .rm.err{background:#3b1414;color:#ffb0b0;border:1px solid #ff5c5c40;}
        .rm.ok{background:#0f2b1e;color:#95f0c8;border:1px solid #00e5a040;}
        .rtoggle{background:none;border:none;color:#00b8ff;font-size:.65rem;cursor:pointer;margin-top:4px;font-family:inherit;text-decoration:underline;}
      `}</style>
      <div className="rc">
        <h1>Nueva contraseña</h1>
        <p>Define una nueva contraseña para tu cuenta.</p>
        {!ready ? (
          <div className="rm err">Enlace inválido o expirado. Solicita uno nuevo desde la pantalla de login.</div>
        ) : (
          <form onSubmit={submit}>
            <div className="rf">
              <label className="rl">Nueva contraseña</label>
              <input className="ri" type={show ? "text" : "password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="rf">
              <label className="rl">Repite la contraseña</label>
              <input className="ri" type={show ? "text" : "password"} required minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              <button type="button" className="rtoggle" onClick={() => setShow(v => !v)}>{show ? "Ocultar" : "Mostrar"} contraseña</button>
            </div>
            <button className="rb" type="submit" disabled={loading}>{loading ? "..." : "Guardar"}</button>
          </form>
        )}
        {msg && <div className={`rm ${msg.type}`}>{msg.text}</div>}
      </div>
    </div>
  );
}
