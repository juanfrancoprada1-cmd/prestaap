import { createFileRoute, Link, Outlet, useRouterState, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { LayoutDashboard, Users, HandCoins, Settings, LogOut, ShieldAlert, ChevronDown } from "lucide-react";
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
    if (role === "sub-admin" && path !== "/admin") navigate({ to: "/admin", replace: true });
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

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <Sidebar collapsible="icon">
          <SidebarHeader className="px-4 py-3 border-b">
            <div className="font-semibold">PrestApp Admin</div>
            <div className="text-xs text-muted-foreground truncate">
              Rango: <span className="font-medium text-foreground">{roleLabel(role)}</span>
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
                        <SidebarMenuButton asChild isActive={active}>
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
          </SidebarContent>
          <SidebarFooter className="border-t p-2">
            <Button variant="ghost" size="sm" onClick={handleSignOut} className="w-full justify-start gap-2">
              <LogOut className="h-4 w-4" /> Cerrar sesión
            </Button>
          </SidebarFooter>
        </Sidebar>
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center border-b px-2 gap-2 bg-background/80 backdrop-blur sticky top-0 z-10">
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
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="ml-auto text-xs text-muted-foreground truncate max-w-[50%]">
              {user?.email ?? user?.id}
            </div>
          </header>
          <main className="flex-1 p-4 md:p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
