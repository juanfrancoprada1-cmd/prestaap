# Plan de implementación — PrestApp

Son 11 áreas grandes que tocan backend (Supabase), auth, un HTML monolítico (`public/prestapp.html`) y PWA/offline. Para no romper la app (calculadora, reportes, PWA, realtime que ya funcionan) lo divido en **4 fases**. Cada fase es un turno independiente, verificable y desplegable.

Ya hecho en turnos anteriores (base sobre la que construyo): tablas `profiles`, `user_roles` (con `super_admin`), `client_access`, `login_attempts`, RPCs `has_role`, `can_access_owner`, `grant_client_access`, `revoke_client_access`, `list_my_access_grants`, `list_owners_shared_with_me`, `list_all_accounts`, `resolve_identifier`, `link_email_to_current_user`, `check_login_rate_limit`, `record_login_attempt`, `username_available`, `email_for_username`, trigger `handle_new_user`.

---

## FASE 1 — Datos + permisos reales (backend crítico)

Es la base de casi todo lo demás; sin esto los puntos 1, 6 y 7 no funcionan de verdad.

**Punto 6 (permisos reales) + Punto 1 (historial):**
- Migrar el modelo actual: hoy los clientes viven como JSON dentro de `user_settings.data`. Paso a filas reales en `public.clients` (`owner_id`, `client_key = normalize(nombre)+"|"+nequi`, `name`, `nequi`, `tags text[]`, `active_loan jsonb`, `history jsonb`, `archived bool`). La tabla ya existe con RLS usando `can_access_owner(owner_id)` → owner + grantees ven/editan los mismos clientes.
- Realtime: publicar `clients` en `supabase_realtime` con `REPLICA IDENTITY FULL`.
- Migración de datos: función SQL que lee `user_settings.data.clientes` de cada usuario y hace upsert en `public.clients` agrupando por `nombre+nequi` (préstamos anteriores del mismo par van al `history`, el más reciente sin pagar queda como `active_loan`).
- **No borro `user_settings`** — sigue guardando preferencias (tema, ajustes), solo dejo de guardar `clientes` ahí.

**Punto 7 (super-admin):**
- Insertar mi cuenta en `user_roles` con rol `super_admin` (me pedirás el email/username en el siguiente mensaje, o lo aplico por username `@admin` provisional y luego lo cambias).
- `list_all_accounts()` ya existe y ya bloquea a no-super-admin. RLS de `clients` NO da acceso al super-admin → cumple "ve cuentas pero nunca datos financieros".

## FASE 2 — Auth completa (correo, username, invitado, seguridad)

**Puntos 2, 3, 4, 5.** Reescribo `src/routes/auth.tsx` + agrego `src/routes/reset-password.tsx`:

- Registro/login por **email + contraseña** con auto-confirm (llamo `supabase--configure_auth` con `auto_confirm_email: true`).
- Registro/login por **@username**: internamente creo usuario con email sintético `{username}@username.prestapp.local` (el trigger `handle_new_user` ya lo maneja). Login por username usa RPC `email_for_username` para resolver.
- **Vincular correo real** después: pantalla en perfil que llama `link_email_to_current_user` + `supabase.auth.updateUser({email})`.
- **Recuperación por email**: link "¿olvidaste tu contraseña?" (solo si hay email escrito y contraseña vacía), `resetPasswordForEmail` con `redirectTo: /reset-password`. Página `/reset-password` pública que hace `updateUser({password})`.
- **Modo invitado**: botón "Continuar como invitado" → flag `localStorage.guest=1`, sin llamadas a Supabase. Al registrarse después, subo los `clientes` locales a `public.clients` con el nuevo `owner_id`.
- **Seguridad**: error genérico ("Usuario o contraseña incorrectos"), `check_login_rate_limit` antes de intentar, `record_login_attempt` después, bloqueo 15 min tras 5 fallos, ojo mostrar/ocultar contraseña, validación de formato email frontend, mostrar `last_sign_in_at` desde `profiles` tras login.
- Google OAuth: se mantiene como está.

## FASE 3 — Refactor de `prestapp.html` a la nueva capa de datos

El HTML monolítico hoy lee/escribe `user_settings.data.clientes`. Toco la capa de acceso a datos manteniendo TODA la UI:

- Reemplazo `saveDB`/`loadDB`/`__applyRemote` para que hablen con `public.clients` (CRUD por fila, no blob JSON). Debounce de 600ms se mantiene.
- **Historial por cliente**: la vista de cliente muestra `active_loan` arriba y renderiza `history[]` cronológico debajo (fecha, monto, tasa, cuotas, estado). Al marcar un préstamo como pagado y crear uno nuevo al mismo `client_key`, el anterior se mueve a `history`.
- **Contador único**: `clientes.length` → cuenta filas (que ya son 1 por cliente).
- **Etiquetas**: input de tags en la ficha, filtrables desde el buscador (busca en nombre, nequi y tags).
- **Punto 8 confiabilidad**: `beforeunload`/`visibilitychange` → flush inmediato del debounce; toast rojo visible si el save a la nube falla (además del `console.error` actual); confirmación no solo en eliminar cliente sino también al revocar acceso.
- **Panel de accesos compartidos**: nueva sección "Compartir acceso" con input email/username → `grant_client_access`, lista actual desde `list_my_access_grants`, revocar con confirmación → `revoke_client_access`. Y sección "Cuentas que te dieron acceso" desde `list_owners_shared_with_me` con selector para cambiar de "espacio" activo.
- Realtime pasa a suscribirse a `clients` filtrado por owners visibles (el mío + los que me compartieron).

## FASE 4 — UI/UX, offline y exports

**Punto 10 — Modo claro/oscuro:** paleta clara REAL (no invertida) diseñada aparte, toggle en la barra superior + opción "Automático" (system preference + hora). Convive con los temas de color (Morado/Mar/Bosque…): el tema define acento, el modo define superficie/texto.

**Punto 9 — Offline real:** Service Worker (`public/sw.js`) con estrategia NetworkFirst para HTML y CacheFirst para assets hasheados, registrado con guardas de preview (no registrar en `id-preview--*`, `preview--*`, `lovableproject.com`), kill-switch `?sw=off`. Indicador online/offline en la UI. Cola local de mutaciones en IndexedDB cuando `!navigator.onLine`, drenada al volver online.

**Punto 11 — Exports:** botones nuevos en el panel de reportes → Excel (SheetJS `xlsx`, ya soportado) y PDF (`jspdf` + `jspdf-autotable`) con el mismo desglose mensual/semanal/anual. Backup JSON existente intacto.

**Head/SEO:** actualizo `<head>` de `__root.tsx` con título y descripción reales de PrestApp (no dejar defaults de Lovable).

---

## Riesgos y decisiones

- **Migración de `user_settings.data.clientes` → `public.clients`** es la parte más delicada. La haré idempotente (con `ON CONFLICT (owner_id, client_key)`), y dejo el JSON viejo intacto por si acaso — se puede releer si algo faltó.
- **Cuenta super-admin**: necesito que me digas qué email o username es el tuyo para asignar el rol. Si prefieres, en Fase 1 dejo un RPC `claim_super_admin(_secret text)` con un secreto que tú introduces una sola vez y listo.
- **Auto-confirm email**: activarlo cambia la política de auth de todo el proyecto — lo aplico solo si confirmas.
- **HTML monolítico**: no reescribo la UI; solo cambio la capa de acceso a datos y añado secciones nuevas (compartir, tags, historial, exports, toggle tema, indicador offline).

## Pregunta antes de empezar Fase 1

1. ¿Qué email o username usas tú, para asignarte `super_admin`? (o prefieres el RPC con secreto)
2. ¿Confirmas activar **auto-confirm email** en Supabase Auth?

Con esas dos respuestas arranco Fase 1 en el próximo mensaje.
