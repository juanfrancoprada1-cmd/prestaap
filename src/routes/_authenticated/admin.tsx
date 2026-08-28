import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { LayoutDashboard, Users, Users2, HandCoins, Settings, LogOut, ShieldAlert, ChevronDown, Smartphone, ArrowLeftRight } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { fetchAdminRole, isAdmin, roleLabel, type AdminRole } from "@/lib/admin-roles";
import { usePrestappTheme } from "@/lib/prestapp-theme";
import { Button } from "@/components/ui/button";
import type { User } from "@supabase/supabase-js";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminLayout,
});

type Item = { title: string; url: string; icon: typeof LayoutDashboard; roles: AdminRole[] };

const ALL_ITEMS: Item[] = [
  { title: "Dashboard",       url: "/admin",          icon: LayoutDashboard, roles: ["super-admin", "sub-admin"] },
  { title: "Cuentas",         url: "/admin/accounts", icon: Users,           roles: ["super-admin"] },
  { title: "Clientes",        url: "/admin/clients",  icon: Users,           roles: ["super-admin"] },
  { title: "Préstamos",       url: "/admin/loans",    icon: HandCoins,       roles: ["super-admin"] },
  { title: "Grupos",          url: "/admin/groups",   icon: Users2,          roles: ["super-admin", "sub-admin"] },
  { title: "Configuración",   url: "/admin/settings", icon: Settings,        roles: ["super-admin"] },
];


function AdminLayout() {
  usePrestappTheme();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<AdminRole>("none");
  const [loading, setLoading] = useState(true);
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      setRole(await fetchAdminRole(data.user));
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!isAdmin(role)) window.location.replace("/prestapp.html");
  }, [role, loading]);

  useEffect(() => {
    if (loading) return;
    const allowed = role === "sub-admin" ? ["/admin", "/admin/groups", "/admin/groups/settings"] : null;
    if (allowed && !allowed.includes(path)) navigate({ to: "/admin", replace: true });
  }, [role, path, loading, navigate]);


  const items = useMemo(() => ALL_ITEMS.filter((i) => i.roles.includes(role)), [role]);
  const current = items.find((i) => i.url === path) ?? items[0];

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-background text-muted-foreground">
        Cargando panel…
      </div>
    );
  }

  if (!isAdmin(role)) {
    return (
      <div className="min-h-screen grid place-items-center bg-background text-center px-4">
        <div>
          <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
          <p className="mt-3 text-sm text-muted-foreground">Redirigiendo…</p>
        </div>
      </div>
    );
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const goApp = () => window.location.assign("/prestapp.html");

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-background via-background to-primary/5">
        <Sidebar collapsible="icon">
          <SidebarHeader className="px-4 py-4 border-b">
            <div className="flex items-center gap-2">
              <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="font-semibold leading-tight truncate">PrestApp Admin</div>
                <div className="text-[11px] text-muted-foreground truncate">
                  Rango: <span className="font-medium text-primary">{roleLabel(role)}</span>
                </div>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Panel</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => {
                    const active = path === item.url;
                    return (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                          <Link to={item.url} className="flex items-center gap-2">
                            <item.icon className="h-4 w-4" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
            <SidebarGroup>
              <SidebarGroupLabel>Aplicación</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton onClick={goApp} tooltip="Pantalla principal">
                      <Smartphone className="h-4 w-4" />
                      <span>Pantalla principal</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t p-2">
            <Button variant="ghost" size="sm" onClick={handleSignOut} className="w-full justify-start gap-2">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </Button>
          </SidebarFooter>
        </Sidebar>
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center border-b px-2 gap-2 bg-background/70 backdrop-blur-md sticky top-0 z-10">
            <SidebarTrigger />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="gap-1.5 font-semibold text-base">
                  {current?.title ?? "Dashboard"}
                  <ChevronDown className="h-4 w-4 opacity-70" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuLabel>Cambiar vista</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {items.map((it) => (
                  <DropdownMenuItem key={it.url} onSelect={() => navigate({ to: it.url })}>
                    <it.icon className="h-4 w-4 mr-2 opacity-80" />
                    {it.title}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={goApp}>
                  <Smartphone className="h-4 w-4 mr-2 opacity-80" />
                  Pantalla principal
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="ml-auto flex items-center gap-2 min-w-0">
              <Button variant="outline" size="sm" onClick={goApp} className="gap-1.5 hidden sm:inline-flex">
                <ArrowLeftRight className="h-3.5 w-3.5" /> Ir a PrestApp
              </Button>
              <Button variant="outline" size="icon" onClick={goApp} className="sm:hidden" aria-label="Ir a PrestApp">
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground truncate max-w-[40vw]">
                {user?.email ?? user?.id}
              </span>
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 overflow-auto">
            <div className="mx-auto w-full max-w-6xl">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
