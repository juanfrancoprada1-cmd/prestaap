import { Link } from "@tanstack/react-router";
import { Calculator, Wallet, Users2 } from "lucide-react";
import type { ReactNode } from "react";

const itemCls =
  "flex flex-1 flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground sm:flex-none sm:flex-row sm:gap-2 sm:text-sm";
const activeCls = "text-primary";

export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-accent text-sm font-bold text-primary-foreground">P</span>
            <span className="font-semibold">{title}</span>
          </div>
          <nav className="hidden gap-1 sm:flex">
            <NavItems />
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:pb-10">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border/60 bg-background/95 px-2 py-1.5 backdrop-blur sm:hidden">
        <NavItems />
      </nav>
    </div>
  );
}

function NavItems() {
  return (
    <>
      <a href="/prestapp.html" className={itemCls}>
        <Calculator className="h-5 w-5 sm:h-4 sm:w-4" /> Inicio
      </a>
      <Link to="/panel" className={itemCls} activeProps={{ className: activeCls }}>
        <Wallet className="h-5 w-5 sm:h-4 sm:w-4" /> Panel
      </Link>
      <Link to="/grupos" className={itemCls} activeProps={{ className: activeCls }}>
        <Users2 className="h-5 w-5 sm:h-4 sm:w-4" /> Grupos
      </Link>
    </>
  );
}
