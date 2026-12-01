# Plan de implementación — Kh

Estado: cliente web/PWA y app Android base completados; auth JWT integrada
(2026-11-30); subtareas y orden manual hnmd 2.0.0 integrados (2026-11-30).
Backend de referencia: hnmd 2.0.0.

## Alcance

- Tareas (`/v1/todos`) y lista de compras (`/v1/shopping`).
- Offline-first: Dexie + outbox, sin depender de red.
- PWA instalable y app Android con Capacitor.
- Fuera de alcance: lector de Hacker News, vistas Markdown para KindleHome,
  multiusuario, múltiples listas y multimoneda.

## Fases

### F0 — Contrato y diseño

- [x] Revisar backend 1.9.0 y congelar el contrato de tareas/compras.
- [x] Revisar backend 1.10.0 y el contrato de auth (login, refresh, devices).
- [x] Norte visual “Libreta de mercado” y tokens en `DESIGN.md`.
- [x] Stack: React + Vite + TypeScript + Tailwind v4 + shadcn/ui.

### F1 — Scaffold

- [x] Vite, TypeScript estricto, React Router, PWA plugin.
- [x] Iconos, manifest y fuentes.
- [x] Shell móvil con navegación inferior y tema claro/oscuro.

### F2 — API y dominio

- [x] Tipos de todo/shopping/status y errores.
- [x] Cliente HTTP con Bearer, ETag, `If-None-Match`, `If-Match` y `X-Request-ID`.
- [x] Dinero MXN, fechas/`tz`, tags, cantidades y selectores.

### F3 — Base local

- [x] Dexie con `todos`, `shopping`, `outbox`, `meta` y `conflicts`.
- [x] Repositorios con escritura local + outbox en una transacción.
- [x] Mapeo server/overlay y live queries.

### F4 — Sincronización

- [x] Pull con snapshot completo, ETag y paginación.
- [x] Push con creación idempotente y `If-Match`.
- [x] Coalescencia de updates, deletes y purchased.
- [x] Reconciliación de `412`, `404`, `401/403`, backoff y conflictos.
- [x] Disparadores: arranque, red, visibilidad, debounce, intervalo, WorkManager.
- [x] Estado de sync visible.

### F5 — Tareas

- [x] Lista, filtros, búsqueda, tags y contadores.
- [x] Crear/editar con hashtags, detalles y fecha límite.
- [x] Marcar hecha, borrar y deshacer.
- [x] Indicador de cambios pendientes.

### F6 — Compras

- [x] Alta rápida y editor completo.
- [x] Cantidad, unidad, precio total en MXN y nota.
- [x] Agrupación por tag primario (pasillo) y sección de comprados.
- [x] Marcar comprado, vaciar comprados y deshacer.
- [x] Totales, progreso y `unpriced_open`.

### F7 — Ajustes y auth

- [x] Onboarding con URL + usuario/contraseña y sesión JWT.
- [x] Validación contra `/v1/status`.
- [x] Sincronización manual, diagnóstico, versión del backend.
- [x] Exportar copia, borrar datos locales y centro de conflictos.
- [x] Tema claro/oscuro.

### F8 — PWA

- [x] Manifest, iconos, shortcuts y share target.
- [x] Service worker con precache y sin cachear `/v1`.
- [x] Persistencia de almacenamiento.
- [x] Recarga offline verificada con el build de producción.

### F9 — Android

- [x] Capacitor 8, `com.miguehm.kh`, proyecto Android.
- [x] Almacenamiento seguro del refresh token.
- [x] Plugin de red y `@capacitor/app` para reanudar.
- [x] WorkManager best-effort con `@capgo/capacitor-background-task`.
- [x] Iconos, splash y `allowBackup=false`.
- [x] APK debug compilado en `android/app/build/outputs/apk/debug/`.

### F11 — Interacción y filtros

- [x] Dropdown de tema claro/oscuro/sistema en la cabecera.
- [x] Sheets de detalle de solo lectura con editar/marcar/borrar.
- [x] Filtro `Sin etiqueta` y persistencia de `status` + `tag`.
- [x] Buscador y filtros sticky al hacer scroll.
- [x] Sync automático silencioso y aviso Android opcional silencioso.
- [x] El quick add de Compras transfiere su texto al editor de detalles.

### F12 — i18n

- [x] i18next + react-i18next con inglés por defecto y español seleccionable.
- [x] Recursos `en`/`es` con paridad de claves y selector en Onboarding/Ajustes.
- [x] Fechas, moneda y cantidades localizadas (`en-US`/`es-MX`).
- [x] PWA, HTML y notificaciones Android con defaults en inglés.

### F13 — Tag heredado al crear

- [x] `defaultTagsForFilter` con tests de `null`, `Sin etiqueta` y tag real.
- [x] Editores de tareas y compras precargan el tag del filtro solo al crear.
- [x] Quick add de compras hereda el tag con aviso discreto y reversible.
- [x] Aviso “heredado del filtro” en los editores de compras y tareas.

### F14 — Contrato hnmd 2.0.0

- [x] Fixture del índice con `schema_version: 2`, `parent_id`, `position` y
  `children_*`.
- [x] `schema_version` guardado en `meta`; la UI oculta jerarquía si el
  servidor es anterior a 2.0.0.
- [x] Verificado el movimiento real contra un hnmd local 2.0.0.

### F15 — Dominio jerárquico

- [x] `filterTodos` separa raíces del scope por `parentId`.
- [x] Orden por `position` con desempate por `created_at`/`id`.
- [x] `visibleMoveTarget`, contadores scoped, progreso y tags de subtarea.
- [x] Tests de raíces, scope, orden mixto Open/Done y tags heredados.

### F16 — Persistencia y outbox

- [x] Crear hija con `parent_id` y posición de cola.
- [x] `moveTodoLocal` reindexa grupos viejo/nuevo de forma optimista.
- [x] Un solo op `move` por tarea; create + move se reduce a create cuando la
  posición final es la cola.
- [x] Borrado de padre bloqueado; undo de hija restaura su posición.
- [x] Tests de repositorio para mover, cambiar de padre, borrar y restaurar.

### F17 — API y sync

- [x] `moveTodo` con `POST /move` e `If-Match`.
- [x] `todo.move` en push, claves de overlay y rebase en `412`.
- [x] `409 has_children` revierte el borrado local.
- [x] `pullTodos` conserva la jerarquía y guarda `todos.schema`.

### F18 — Lista principal

- [x] Solo raíces, contadores y tags de raíces.
- [x] Badge de progreso `hechas/total` y acceso al scope.
- [x] Menú de acciones con subtareas, mover, cambiar padre y editar/borrar.
- [x] `Subir/Bajar` calculado sobre la lista visible.

### F19 — Scope de subtareas

- [x] Ruta `/todos/:taskId` con Atrás y cabecera del padre.
- [x] Chips `Todas/Abiertas/Hechas/Por vencer/Vencidas` con contadores scoped.
- [x] Tags ocultos, búsqueda scoped y `+` que crea una hija.
- [x] `Cambiar de padre`, `Hacer tarea principal`, mover y borrar.
- [x] Back de Android vuelve a `/todos` desde el scope.

### F20 — Documentación y release

- [x] `README.md`, `DESIGN.md`, `AGENTS.md` y `CHANGELOG.md` actualizados.
- [x] Bump a 0.4.0 (`package.json`, lockfile, Android `versionCode 3`).
- [x] Gates: lint, 47 tests, build y `android:build`.
- [x] Smoke real en Chrome headless contra hnmd 2.0.0 local: lista principal
  solo con raíces, scope con 4 hijas y contadores, `+` crea hija con tags del
  padre, mover una hecha entre abiertas, offline con un solo `move` en outbox
  y sync correcto al reconectar.
- [ ] Tag `v0.4.0` y despliegue de la PWA.

### F21 — Decisiones de UI (auditoría 2026-11-30)

- [x] `Subir/Bajar` en el menú `⋯`, siempre presentes y deshabilitados en el
  borde; DESIGN.md corregido.
- [x] Modelo único de filtros: `Abiertas · Hechas · Todas · Por vencer ·
  Vencidas`, contadores en todas las pantallas; scope en `Todas` sin persistir.
- [x] Escala tipográfica cerrada con `.text-overline`; nada por debajo de 11 px;
  sin Inter.
- [x] Tokens con contraste verificado: `primary #aa472f`, `muted #6b6256`,
  `control #8f8474 / #7a7062`.
- [x] Política de feedback (toasts, confirmaciones, validación inline) y
  variantes de `SettingsRow` documentadas.

### F22 — Accesibilidad crítica

- [x] Objetivos táctiles ≥ 44 px (`.touch-target`, chips, cerrar sheet, tema,
  progreso, Vaciar, Reintentar, idioma de onboarding, ítems de menú).
- [x] Contraste de `primary`, `muted`, borde de controles e inputs.
- [x] `role="checkbox"`/`aria-checked` en filas; `sr-only` del punto de sync;
  `aria-label` en búsqueda y añadido rápido; `aria-pressed` en tags;
  `role="status"` en `SyncBanner`; nombres en copiar/revocar.
- [x] `prefers-reduced-motion` (`motion-safe:` y media query global).

### F23 — Primitivos compartidos

- [x] `Chip`, `IconButton`, `ConfirmSheet`, `SettingsRow` con variantes.
- [x] Filas con el `Checkbox` compartido.
- [x] `Sheet` con ancho máximo, salida animada y cerrar de 44 px.
- [x] Toaster único (`AppToaster`) con tokens y tema.

### F24 — Consistencia entre pantallas

- [x] Filtros unificados en Compras, Tareas y scope.
- [x] Cabecera compacta; un solo alta por pantalla.
- [x] Detalle sin datos duplicados y con bloque `Avanzado`.
- [x] Editores: validación inline, aviso de cambios sin guardar, tags
  compartidos con límite visible, unidades traducidas.
- [x] Toasts según la política; `window.confirm` reemplazado.
- [x] i18n: versión desde `package.json`, orden de tags por idioma, nombre de
  dispositivo traducido.
- [x] Bugs: título de carga del scope e icono de `Hacer tarea principal`.

### F25 — Lógica compartida de tareas

- [x] Hook `useTodoActions` usado por `TodosPage` y `SubtasksPage`.

### F26 — Verificación UI

- [x] Gates (2026-11-30): lint, 52 tests, build y `android:build`.
- [x] Tests de `aria-pressed`/`aria-checked` en `FilterToolbar` y `TodoRow`.
- [x] Revisión visual en Chromium headless (390 px y 900 px, claro/oscuro,
  offline): Compras, detalle con `Avanzado`, validación, descarte, menú de
  fila, scope, Ajustes, confirmación y sheet en tablet.
- [ ] Revisión manual con TalkBack y teclado en dispositivo.

### F27 — Alta con botón flotante

- [x] DESIGN.md y AGENTS.md: FAB como único alta en pantallas de lista.
- [x] Componente `Fab` (56 px, alineado a la columna, sobre la nav y el
  `safe-area`) y hook `useKeyboardOpen` sin dependencias.
- [x] Tareas, scope (deshabilitado en `MAX_SUBTASKS`) y Compras (abre el editor
  con el texto del añadido rápido); sin botón de alta en la cabecera.
- [x] Oculto con sheet abierto o teclado visible; `pb` del shell suficiente para
  que la última fila quede libre.
- [x] Tests del `Fab`: nombre, deshabilitado, `inert` con sheet y oculto con
  foco en táctil (no en escritorio).
- [x] Gates (2026-11-30): lint, 57 tests, build y `android:build`; capturas
  390/900 px claro/oscuro (última fila libre, alineado a la columna, oculto
  con el editor abierto).
- [x] Añadido rápido sin `+` propio: Enter o icono `↵` en el campo; foco de
  vuelta al campo tras guardar (verificado en Chromium).
- [x] Prueba en dispositivo Android (2026-11-30): teclado real, barra de
  gestos y añadido rápido en ráfaga.

## Deuda

- [ ] Claves i18n sin uso previas a F21 (`common.add`, `common.taskCount`,
      `sync.changesToSync`, `settings.toasts.validated`, …): limpiar o usar.
- [ ] El tirador del sheet es solo visual; valorar arrastrar para cerrar.
- [ ] Resumen de Compras plegable si la lista crece (hoy solo compactado).
- [ ] Traducir `README.md`, `DESIGN.md` y `PLAN.md` a inglés. Mantener español
      como versión secundaria o reemplazar según se decida.

### A4 — Auth JWT

- [x] `auth/config` público y detección de servidor incompatible.
- [x] Login usuario/contraseña; access en memoria y refresh persistido.
- [x] Refresh single-flight ante `401 token_expired` y retry único.
- [x] Migración/limpieza de `kh.apiKey`; datos Dexie intactos.
- [x] Logout, logout-all y cambio de servidor.
- [x] Dispositivos: listar, crear token una sola vez, copiar y revocar.
- [x] i18n en/es y tests de sesión/API.

### A6 — Retirada de API key / hnmd 2.0.0 (deuda técnica diferida)

Estado: **deuda técnica diferida (2026-11-30)**. La web ya es JWT-only y no
tiene fallback a `api_key`; el backend sigue en `AUTH_MODE=dual` para clientes
antiguos.

- [ ] Eliminar el cleanup de `kh.apiKey` y la traducción `missing_api_key`
  cuando hnmd 2.0.0 ya no acepte API keys.
- [ ] Retirar la mención a `AUTH_MODE=dual` del README local y del diagnóstico.
- [ ] Verificar que ninguna PWA cacheada con la versión 0.1.0 siga enviando
  API key antes de cambiar el backend a `AUTH_MODE=jwt`.
- [ ] Actualizar la guía de despliegue a JWT-only y OpenAPI 2.0.0.
- [ ] Revisar la CSP y el almacenamiento del refresh (localStorage) cuando web
  y API compartan origen.

### F10 — Verificación

- [x] `npm test` (incluye auth, untagged, tag heredado, jerarquía, orden manual,
      i18n y formatos).
- [x] `npm run build`.
- [x] Flujo real contra backend local 2.0.0: login, refresh, alta, compra, tarea,
      subtarea, movimiento, offline, reconexión y sincronización.
- [x] `./gradlew assembleDebug`.
- [ ] Probar el APK en un dispositivo/emulador físico con login JWT.
- [ ] Configurar keystore y build de release para distribución.
- [ ] Probar los avisos silenciosos de Android en dispositivo.

## Pendientes conocidos

- Android share intent entrante (el share target web ya funciona).
- Delta sync con tombstones si la lista crece mucho.
- Tests E2E automatizados con Playwright.
- Firma de release y publicación (Play Store o APK).
