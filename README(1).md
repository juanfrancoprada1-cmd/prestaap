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
| Gestor de paquetes | [Bun](https://bun.sh) (`bun.lock`) |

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

## Rutas

| Ruta | Acceso | Descripción |
| --- | --- | --- |
| `/` | Público | Calculadora de préstamos |
| `/auth` | Público | Inicio de sesión y registro |
| `/reset-password` | Público | Restablecer contraseña |
| `/panel` | Sesión | Panel financiero |
| `/grupos` | Sesión | Gestión de grupos |
| `/admin/*` | Sesión + rol admin | Cuentas, clientes, préstamos y ajustes |
| `POST /api/admin-claim` | Sesión + secreto | Asigna el rol `super-admin` |

## Modelo de datos (Supabase)

Las migraciones en `supabase/migrations/` definen, entre otras, estas tablas:

- `user_settings`: ajustes y datos de la calculadora por usuario. Los clientes y préstamos se guardan en el JSON `data.clients`.
- `clients`, `client_access`: clientes y acceso compartido entre usuarios.
- `groups`, `group_members`: grupos, miembros y rol de cada uno. Los permisos por rol se guardan en `role_permissions`.
- `profiles`, `user_roles`, `login_attempts`: perfiles, roles administrativos y control de intentos de login.
- `pockets`, `pocket_transactions`: bolsillos y sus movimientos.

Todas las tablas usan **Row Level Security**. Las operaciones sensibles se hacen con funciones RPC (`join_group_by_code`, `regenerate_invite_code`, `list_group_members`, `claim_super_admin`, entre otras) y la autorización de roles vive siempre en la base de datos, nunca en el navegador.

## Empezar en local

### Requisitos

- [Bun](https://bun.sh)
- Un proyecto de [Supabase](https://supabase.com) con las migraciones aplicadas

### Instalación

```sh
git clone https://github.com/juanfrancoprada1-cmd/prestaap.git
cd prestaap
bun install
bun run dev
```

### Variables de entorno

El archivo `.env` de la raíz lo genera y mantiene Lovable Cloud con la conexión a Supabase. Solo contiene claves públicas (URL, clave publicable e id del proyecto), así que puede estar en el repositorio. Si montas tu propio proyecto de Supabase, reemplaza estos valores:

```env
SUPABASE_URL=https://<tu-proyecto>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<tu-clave-publicable>
SUPABASE_PROJECT_ID=<id-del-proyecto>

VITE_SUPABASE_URL=https://<tu-proyecto>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<tu-clave-publicable>
VITE_SUPABASE_PROJECT_ID=<id-del-proyecto>
```

Variables **solo de servidor** (nunca deben llevar el prefijo `VITE_` ni subirse al repositorio):

| Variable | Uso |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Cliente administrativo de Supabase (`client.server.ts`) |
| `PRESTAPP_OWNER` | Contraseña para reclamar el rol super-admin en `/api/admin-claim` |

### Base de datos

Aplica las migraciones con la [CLI de Supabase](https://supabase.com/docs/guides/cli):

```sh
supabase link --project-ref <id-del-proyecto>
supabase db push
```

## Scripts

| Comando | Descripción |
| --- | --- |
| `bun run dev` | Servidor de desarrollo |
| `bun run build` | Build de producción |
| `bun run build:dev` | Build en modo desarrollo |
| `bun run preview` | Vista previa del build |
| `bun run lint` | Revisión con ESLint |
| `bun run format` | Formateo con Prettier |

## Despliegue

El proyecto está conectado a [Lovable](https://lovable.dev), que publica la app en https://prest4pp.lovable.app. Los cambios que se suben a la rama conectada se sincronizan con el editor de Lovable.

> [!IMPORTANT]
> Evita reescribir el historial ya publicado (force push, rebase, amend o squash de commits subidos). Eso reescribe el historial del lado de Lovable y puedes perder el historial del proyecto. Mantén la rama conectada siempre en un estado funcional.

## Hoja de ruta

Según `.lovable/plan.md`, lo que está planeado o en curso:

- Pagos con comprobante: tabla `payments`, bucket privado `payment-receipts` y modal al marcar una cuota como pagada.
- Ingresos por canal: efectivo, Nequi, Bancolombia, Daviplata y otros.
- Revisión SEO: encabezados y nombres accesibles, títulos y descripciones únicos, sitemap, reglas para crawlers y una guía sobre cómo calcular intereses de un préstamo.

## Seguridad

- Las claves publicables de Supabase pueden ir en el cliente, pero la clave `service_role` jamás.
- Los roles administrativos se validan en la base de datos, no con datos del navegador.
- Si encuentras una vulnerabilidad, repórtala de forma privada al propietario del repositorio antes de divulgarla.

## Licencia

Proyecto privado. Todos los derechos reservados.
