# PrestApp

**Gestión de préstamos personales, rápida y segura.** Calcula cuotas e intereses, controla clientes y cobros, registra mora y trabaja en equipo mediante grupos con roles.

**App en vivo:** https://prest4pp.lovable.app

> **Norte del producto:** que los prestamistas cobren cada cuota que sus clientes les deben.
> **Métrica clave:** cuotas marcadas como pagadas cada semana.

---

## Características

- **Calculadora pública (`/`)**: calcula préstamos sin necesidad de iniciar sesión. Permite limpiar, copiar, exportar, importar y personalizar. La versión HTML original sigue disponible en `/prestapp.html` por compatibilidad.
- **Panel financiero (`/panel`)**: cartera activa, cobros del mes, clientes activos, clientes en mora, prestado y cobrado en el mes, alertas por vencimientos y los próximos cobros. Se puede alternar entre *Solo mis datos* y *Todo el grupo*.
- **Grupos (`/grupos`)**: crear o unirse a un grupo con código de invitación `PREST-XXXX`, administrar miembros y roles (`admin`, `editor`, `viewer`), editar datos e imagen del grupo, regenerar el código, abandonar o eliminar el grupo.
- **Permisos por rol**: cada grupo define qué puede ver y hacer cada rol (ver balance, clientes activos y antiguos, préstamos, agregar clientes y préstamos).
- **Interés y mora**: fórmula de interés según el tipo de préstamo y mora diaria configurable por usuario.
- **Autenticación flexible**: inicio de sesión con correo, con nombre de usuario o como invitado, con recuperación de contraseña y limitación de intentos de login.
- **Administración (`/admin/*`)**: cuentas, clientes, préstamos y ajustes avanzados, visibles solo para super-admin y sub-admin.
- **Navegación adaptable**: barra inferior en móvil y navegación compacta en escritorio.

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Framework | [TanStack Start](https://tanstack.com/start) + [TanStack Router](https://tanstack.com/router) (rutas basadas en archivos, SSR) |
| UI | React 19, Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com) (estilo *new-york*) y Radix UI, lucide-react |
| Datos en cliente | TanStack Query, React Hook Form, Zod |
| Gráficos | Recharts |
| Backend | [Supabase](https://supabase.com): Postgres con RLS, Auth y Storage |
| Build y despliegue | Vite 8, Nitro y [Lovable](https://lovable.dev) |
| Calidad de código | TypeScript (modo estricto), ESLint, Prettier |
| Gestor de paquetes | Bun o npm (hay `bun.lock` y `package-lock.json`) |

## Estructura del proyecto

```
.
├── public/                  # Favicon y calculadora HTML original (prestapp.html)
├── src/
│   ├── components/
│   │   ├── groups/          # GroupsManager, InviteCodeCard, RoleBadge, GroupAvatar
│   │   ├── ui/              # Componentes shadcn/ui
│   │   └── AppNav.tsx       # Navegación principal
│   ├── hooks/               # Hooks reutilizables (p. ej. use-mobile)
│   ├── integrations/
│   │   ├── supabase/        # Clientes (navegador y servidor), middleware de auth y tipos generados
│   │   └── lovable/         # Integración con Lovable Cloud Auth
│   ├── lib/
│   │   ├── portfolio.ts     # Lectura de cartera y cálculo de métricas del panel
│   │   ├── groups.ts        # Grupos, miembros, roles y permisos
│   │   ├── admin-roles.ts   # Rol administrativo del usuario (fuente de verdad: la base de datos)
│   │   └── ...              # Tema, utilidades y manejo de errores
│   ├── routes/
│   │   ├── index.tsx        # Calculadora pública
│   │   ├── auth.tsx         # Login y registro
│   │   ├── reset-password.tsx
│   │   ├── _authenticated/  # Rutas protegidas: panel, grupos y admin
│   │   └── api/admin-claim.ts   # Endpoint de servidor para reclamar super-admin
│   ├── router.tsx · start.ts · server.ts · styles.css
│   └── routeTree.gen.ts     # Generado automáticamente, no editar a mano
├── supabase/
│   ├── config.toml
│   └── migrations/          # Esquema, funciones RPC y políticas RLS
└── .lovable/                # Plan de producto, norte y revisión SEO
```
