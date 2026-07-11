import { useEffect } from "react";

// Reads PrestApp personalization stored by public/prestapp.html (localStorage key "pa4set")
// and applies matching CSS variables to the admin panel so both surfaces share look & feel.

const AMAP: Record<string, string> = {
  g: "#00e5a0",
  b: "#00b8ff",
  p: "#9b59ff",
  k: "#ff5ca8",
  o: "#ff8c00",
  y: "#e8ff00",
  red: "#ff4444",
};

const THEMES: Record<string, { bg: string; card: string; fg: string; muted: string; border: string }> = {
  dark:    { bg: "#0a0c10", card: "#12151b", fg: "#e8edf5", muted: "#8a93a3", border: "#1f2530" },
  mid:     { bg: "#1a1030", card: "#241944", fg: "#eee6ff", muted: "#a396c7", border: "#2f2456" },
  sea:     { bg: "#03131f", card: "#0a2233", fg: "#e0f2ff", muted: "#7fa8c2", border: "#12354f" },
  forest:  { bg: "#0a1a10", card: "#122a1c", fg: "#e2f5e5", muted: "#8ab098", border: "#1c3c28" },
  sunset:  { bg: "#1f0d10", card: "#331519", fg: "#ffe8ea", muted: "#c99598", border: "#4a1e24" },
};

const FONT: Record<string, string> = {
  mono: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
  sans: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  sys:  'system-ui, sans-serif',
};

const RADIUS: Record<string, string> = { "0": "0px", "1": "4px", "2": "6px", "3": "10px", "4": "14px", "5": "20px" };

function hexToOklchApprox(hex: string): string {
  // Convert HEX to oklch(...) using a rough approximation (via HSL) so shadcn tokens accept it.
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  // oklch L close to perceptual; chroma proxy 0.15 * s
  return `oklch(${l.toFixed(3)} ${(s * 0.18).toFixed(3)} ${h.toFixed(1)})`;
}

export function applyPrestappTheme() {
  try {
    const raw = localStorage.getItem("pa4set");
    const s = raw ? JSON.parse(raw) : {};
    const theme = THEMES[s.theme as string] ?? THEMES.dark;
    const accent = (s.accentC as string) || AMAP[s.accent as string] || AMAP.g;
    const root = document.documentElement;
    root.classList.add("dark");

    const set = (k: string, v: string) => root.style.setProperty(k, v);
    set("--background", hexToOklchApprox(theme.bg));
    set("--foreground", hexToOklchApprox(theme.fg));
    set("--card", hexToOklchApprox(theme.card));
    set("--card-foreground", hexToOklchApprox(theme.fg));
    set("--popover", hexToOklchApprox(theme.card));
    set("--popover-foreground", hexToOklchApprox(theme.fg));
    set("--muted", hexToOklchApprox(theme.card));
    set("--muted-foreground", hexToOklchApprox(theme.muted));
    set("--accent", hexToOklchApprox(theme.card));
    set("--accent-foreground", hexToOklchApprox(theme.fg));
    set("--border", hexToOklchApprox(theme.border));
    set("--input", hexToOklchApprox(theme.border));
    set("--secondary", hexToOklchApprox(theme.border));
    set("--secondary-foreground", hexToOklchApprox(theme.fg));
    set("--primary", hexToOklchApprox(accent));
    set("--primary-foreground", hexToOklchApprox(theme.bg));
    set("--ring", hexToOklchApprox(accent));
    set("--sidebar", hexToOklchApprox(theme.card));
    set("--sidebar-foreground", hexToOklchApprox(theme.fg));
    set("--sidebar-primary", hexToOklchApprox(accent));
    set("--sidebar-primary-foreground", hexToOklchApprox(theme.bg));
    set("--sidebar-accent", hexToOklchApprox(theme.border));
    set("--sidebar-accent-foreground", hexToOklchApprox(theme.fg));
    set("--sidebar-border", hexToOklchApprox(theme.border));
    set("--sidebar-ring", hexToOklchApprox(accent));
    set("--radius", RADIUS[String(s.radius ?? "3")] ?? "10px");
    document.body.style.fontFamily = FONT[s.ff as string] ?? FONT.mono;
  } catch {
    /* noop */
  }
}

export function usePrestappTheme() {
  useEffect(() => {
    applyPrestappTheme();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "pa4set") applyPrestappTheme();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
}
