import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";
import type { Database } from "@/integrations/supabase/types";

function passwordMatches(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export const Route = createFileRoute("/api/admin-claim")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const auth = request.headers.get("authorization") ?? "";
          const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
          if (!token) return new Response(JSON.stringify({ ok: false, error: "unauthorized" }), { status: 401 });

          const expected = process.env.PRESTAPP_OWNER;
          if (!expected) return new Response(JSON.stringify({ ok: false, error: "server_misconfigured" }), { status: 500 });

          let body: { password?: string };
          try {
            body = (await request.json()) as { password?: string };
          } catch {
            return new Response(JSON.stringify({ ok: false, error: "bad_request" }), { status: 400 });
          }
          const password = String(body?.password ?? "");
          if (!password) return new Response(JSON.stringify({ ok: false, error: "bad_password" }), { status: 400 });

          // Validate the caller's session using the publishable client
          const supabaseUser = createClient<Database>(
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_PUBLISHABLE_KEY!,
            { auth: { persistSession: false, autoRefreshToken: false, storage: undefined } },
          );
          const { data: userData, error: userErr } = await supabaseUser.auth.getUser(token);
          if (userErr || !userData?.user) {
            return new Response(JSON.stringify({ ok: false, error: "unauthorized" }), { status: 401 });
          }

          if (!passwordMatches(password, expected)) {
            return new Response(JSON.stringify({ ok: false, error: "bad_password" }), { status: 403 });
          }

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error: insErr } = await supabaseAdmin
            .from("user_roles")
            .upsert({ user_id: userData.user.id, role: "super-admin" }, { onConflict: "user_id,role" });
          if (insErr) {
            return new Response(JSON.stringify({ ok: false, error: insErr.message }), { status: 500 });
          }
          return new Response(JSON.stringify({ ok: true, role: "super-admin" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        } catch (e) {
          const msg = e instanceof Error ? e.message : "server_error";
          return new Response(JSON.stringify({ ok: false, error: msg }), { status: 500 });
        }
      },
    },
  },
});
