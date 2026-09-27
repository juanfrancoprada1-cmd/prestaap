import { supabase } from "@/integrations/supabase/client";

export type Cuota = { num: number; date: string; value: number; paid: boolean; paidDate?: string | null };
export type PClient = {
  id: string;
  name: string;
  nequi?: string;
  amount: number;
  loanDate?: string;
  savedAt?: string;
  dailyMora?: number;
  cuotas: Cuota[];
  owner_id: string;
};

/** Reads clients stored by the calculator (user_settings.data.clients). RLS limits rows to self + group mates. */
export async function fetchPortfolio(): Promise<PClient[]> {
  const { data, error } = await supabase.from("user_settings").select("user_id, data");
  if (error) throw error;
  const out: PClient[] = [];
  for (const row of data ?? []) {
    const list = ((row.data as { clients?: unknown[] } | null)?.clients ?? []) as Omit<PClient, "owner_id">[];
    for (const c of list) {
      if (!c || !Array.isArray(c.cuotas)) continue;
      out.push({ ...c, amount: Number(c.amount) || 0, owner_id: row.user_id });
    }
  }
  return out;
}

const DAY = 86_400_000;
export function today0() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
export function parseDay(s?: string | null) {
  if (!s) return null;
  const d = new Date(s + (s.length === 10 ? "T00:00:00" : ""));
  return Number.isNaN(d.getTime()) ? null : d;
}
export function daysUntil(s: string) {
  const d = parseDay(s);
  return d ? Math.round((d.getTime() - today0().getTime()) / DAY) : 0;
}

export type Metrics = ReturnType<typeof computeMetrics>;

export function computeMetrics(list: PClient[]) {
  const t = today0();
  const ym = (d: Date | null) => (d ? d.getFullYear() * 12 + d.getMonth() : -1);
  const nowYm = ym(t);
  let cartera = 0, porCobrarMes = 0, prestadoMes = 0, cobradoMes = 0, moraMonto = 0;
  let activos = 0, venceHoyManana = 0;
  const morosos = new Set<string>();
  const upcoming: { client: PClient; cuota: Cuota; days: number }[] = [];

  for (const c of list) {
    const pending = c.cuotas.filter((q) => !q.paid);
    if (pending.length) activos++;
    if (ym(parseDay(c.loanDate ?? c.savedAt?.slice(0, 10))) === nowYm) prestadoMes += c.amount;
    for (const q of c.cuotas) {
      const v = Number(q.value) || 0;
      if (q.paid) {
        if (ym(parseDay(q.paidDate)) === nowYm) cobradoMes += v;
        continue;
      }
      cartera += v;
      const days = daysUntil(q.date);
      if (ym(parseDay(q.date)) === nowYm || days < 0) porCobrarMes += v;
      if (days < 0) {
        morosos.add(c.owner_id + c.id);
        moraMonto += v + (Number(c.dailyMora) || 0) * -days;
      } else if (days <= 1) venceHoyManana++;
      upcoming.push({ client: c, cuota: q, days });
    }
  }
  upcoming.sort((a, b) => a.days - b.days);
  return {
    cartera, porCobrarMes, prestadoMes, cobradoMes, moraMonto,
    activos, morosos: morosos.size, venceHoyManana,
    upcoming: upcoming.slice(0, 5),
  };
}

export function money(n: number) {
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
}
