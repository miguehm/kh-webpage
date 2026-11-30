# Plan de implementación — Kh

Estado: cliente web/PWA y app Android base completados; auth JWT integrada
(2026-11-30). Backend de referencia: hnmd 1.10.0.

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

## Deuda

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

- [x] `npm test` (31 tests; incluye auth, untagged, tag heredado, i18n y formatos).
- [x] `npm run build`.
- [x] Flujo real contra backend local 1.10.0: login, refresh, alta, compra, tarea, offline,
      reconexión y sincronización.
- [x] `./gradlew assembleDebug`.
- [ ] Probar el APK en un dispositivo/emulador físico con login JWT.
- [ ] Configurar keystore y build de release para distribución.
- [ ] Probar los avisos silenciosos de Android en dispositivo.

## Pendientes conocidos

- Android share intent entrante (el share target web ya funciona).
- Delta sync con tombstones si la lista crece mucho.
- Tests E2E automatizados con Playwright.
- Firma de release y publicación (Play Store o APK).
