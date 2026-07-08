## Alcance

11 áreas grandes sobre `public/prestapp.html` + backend Lovable Cloud actual. Mantengo diseño, cálculos, PWA install y realtime. Reescribo la capa de datos porque el modelo actual (todo el array de clientes como JSON en `user_settings.data`) hace imposible compartir acceso real con RLS (punto 6).

---

## Cambios de base de datos (una sola migración)

**Rediseño de `clients`** (ya existe pero sin uso):
- Nuevas columnas: `owner_id uuid` (dueño real de los datos), `client_key text` (nombre normalizado + nequi, para agrupar), `active_loan jsonb` (préstamo activo), `history jsonb[]` (préstamos pasados), `tags text[]`, `archived bool`.
- Índice único `(owner_id, client_key)` → garantiza una ficha por cliente.

**Nuevas tablas:**
- `profiles` — `user_id`, `username citext UNIQUE`, `email`, `display_name`, `last_sign_in_at`, `created_at`. Trigger en `auth.users` para crear fila. Username con constraint UNIQUE real (punto 3).
- `client_access` — `owner_id`, `grantee_id`, `granted_at`. RLS: dueño gestiona; el invitado ve filas donde `grantee_id = auth.uid()` (punto 6).
- `app_roles` — enum `('super_admin')` + tabla `user_roles(user_id, role)`. Función `has_role()` SECURITY DEFINER. Seed manual de mi cuenta como super_admin desde el panel tras primer login (punto 7).
- `login_attempts` — `identifier text`, `attempted_at`, `success bool`. Función `check_login_rate_limit(identifier)` que devuelve boolean (punto 5, rate limit básico).

**Políticas RLS de `clients`:**
- SELECT/INSERT/UPDATE/DELETE: `owner_id = auth.uid() OR EXISTS (client_access WHERE owner_id = clients.owner_id AND grantee_id = auth.uid())`.
- Super_admin: NO tiene acceso a `clients` (punto 7 explícito: solo lista de cuentas).

**RPCs SECURITY DEFINER:**
- `resolve_identifier(text) → uuid` — acepta email o `@username`, devuelve user_id (para invitar a alguien por username sin filtrar profiles al público).
- `grant_client_access(text)` / `revoke_client_access(uuid)` — el owner llama, valida, escribe en `client_access`.
- `link_email_to_username_account(email)` — para el punto 3 (vincular correo a cuenta @username creada).
- `list_all_accounts()` — solo super_admin; devuelve `{user_id, email, username, created_at, last_sign_in_at}` sin datos financieros (punto 7).

**Migración de datos existentes:** al primer login tras el deploy, si `user_settings.data.clients` tiene contenido y `clients` está vacío para ese usuario, se hace insert por lote (uno por cliente, deduplicado por `client_key`).

**Realtime:** cambiar la publicación `supabase_realtime` de `user_settings` a `clients` + `client_access` + `profiles`.

---

## Cambios en `public/prestapp.html`

**Capa de datos (`__db`):** reemplazo `saveDB`/`__applyRemote` actuales por CRUD por fila contra `clients`. Cada mutación (nuevo cliente, pago cuota, edición, etiqueta) hace `upsert/update` sobre la fila correcta. Debounce reducido a 300ms + **flush en `visibilitychange` y `beforeunload`** (punto 8). Cola local `pendingOps[]` en localStorage: si falla el envío (offline o error), encola y muestra badge "N cambios sin sincronizar". Al recuperar `online`, reenvía en orden (punto 9). Toast rojo cuando un save falla definitivamente (punto 8).

**Agrupación por cliente (punto 1):** el modelo pasa de "array de préstamos" a "array de clientes con `activeLoan` + `history[]`". Cuando el usuario "registra un préstamo" y el nombre+nequi coincide con una ficha existente:
- si esa ficha tiene préstamo activo pagado → mueve el activo a `history` y coloca el nuevo como activo.
- si tiene préstamo activo NO pagado → confirma "este cliente ya tiene un préstamo activo, ¿refinanciar/nuevo?".
Ficha de cliente muestra activo destacado + acordeón "Historial (N)". Contadores, filtros y buscador operan sobre clientes únicos. Chips de etiquetas editables + filtro por etiqueta (multi-select).

**Selector de owner activo:** si `client_access` tiene filas donde soy grantee, aparece un desplegable arriba "Viendo clientes de: [Mío ▼ / Owner X / Owner Y]". Toda la UI opera sobre el owner seleccionado.

**Panel de configuración → Accesos (punto 6):** input "correo o @usuario" + botón "Otorgar acceso total". Lista de accesos activos con botón "Revocar" (con confirmación, punto 8).

**Panel Super-admin (punto 7):** solo visible si `has_role('super_admin')`. Tab dedicado con lista de cuentas (username, email enmascarado, fecha registro, último login). Sin acceso a clientes.

**Modo claro/oscuro + auto (punto 10):** cada tema (Morado, Mar, Bosque, etc.) gana su variante clara con paleta pensada, no invertida. Añado sets `--bg-l`, `--card-l`, `--txt-l`… y clase `body.light`. Toggle en la barra superior (sol/luna/auto). `auto` respeta `prefers-color-scheme` con listener; fallback por hora si el media query no está disponible.

**Reportes → exportar Excel/PDF (punto 11):** botones junto al backup JSON existente. Excel con SheetJS (CDN, ya usable en el HTML plano). PDF con jsPDF + autoTable (CDN). Mismo desglose mensual/semanal/anual que la pantalla.

**Ojo mostrar/ocultar contraseña (punto 5):** en login y registro de la app y en la pantalla `/auth`.

**Indicador de conexión (punto 9):** píldora arriba `● Online` / `● Offline (N pendientes)`.

---

## Cambios en `src/routes/auth.tsx`

Reescribo para cubrir:
- Tabs: **Correo**, **@Usuario**, **Invitado** (punto 4). Toggle explícito "¿Prefieres usar tu correo?" entre correo↔username.
- Correo: signup + signin + Google + **"¿Olvidaste tu contraseña?"** (siempre visible + aparición contextual si email lleno y password vacío, punto 2).
- Username: `@handle` + password. Registro llama a RPC `signup_with_username` (crea `auth.users` con email sintético `<handle>@username.prestapp.local` y crea `profiles.username`). Login busca el email por username y hace `signInWithPassword`. UNIQUE en DB (punto 3).
- Invitado: entra directo a `/prestapp.html?guest=1`. Datos solo en localStorage. Botón "Guardar mi progreso creando cuenta" en la app que sube los clientes locales tras signup (punto 4).
- Ojo de contraseña, validación de formato de email en cliente (punto 2), mensaje de error genérico "Credenciales inválidas" (punto 5).
- Rate limit: antes de intentar login, llamada a `check_login_rate_limit(identifier)`; si bloqueado, muestra "Demasiados intentos, intenta en X minutos".
- Nueva ruta `src/routes/reset-password.tsx` para el flujo recovery (`type=recovery` en hash → `updateUser({password})`).

## Configuración de Supabase Auth (punto 2)

Habilito auto-confirmación de email (`auto_confirm_email: true`) vía la herramienta `supabase--configure_auth` para que el registro con correo entre directo sin pedir confirmar el buzón. Password HIBP también activo. Sign-ups permitidos. Anonymous OFF.

---

## Modo offline real (punto 9)

Añado `public/sw.js` con la estrategia mínima:
- `NetworkFirst` para navegaciones HTML.
- `CacheFirst` para `/prestapp.html` y CDNs de librerías ya usadas (fuentes, SheetJS, jsPDF, Chart.js…).
- Registrar solo en producción, nunca en `id-preview--*`, `preview--*`, `.lovableproject.com`, ni dentro de iframe. Soporte `?sw=off` para desregistrar.

La cola de cambios ya vive en `__db` arriba; el SW solo sirve el shell offline.

---

## Fuera de alcance en esta pasada

Emails transaccionales personalizados (los de recovery van con la plantilla por defecto de Supabase — funcional pero no marca PrestApp). Si lo quieres luego, se scaffoldea con Lovable Emails.

---

## Orden de ejecución

1. Migración de DB (tablas, RLS, RPCs, realtime, seed super_admin manual después).
2. `supabase--configure_auth` (auto-confirmación).
3. Reescritura de `src/routes/auth.tsx` + nueva `reset-password.tsx`.
4. Refactor de `prestapp.html`: capa `__db` nueva + agrupación por cliente + panel accesos + super-admin + tema claro + export + offline UI + ojo.
5. `public/sw.js` + registro guardado.
6. Verificación: build, prueba de login por username, invitación entre 2 cuentas, exportar PDF/Excel, toggle claro/oscuro, offline.

Es un cambio grande y toca casi todo. ¿Le doy al plan tal cual o quieres ajustar algo antes de empezar?
