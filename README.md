# Kh — cliente web y Android para hnmd

Cliente offline-first para las tareas y la lista de compras de
[`hnmd`](https://github.com/miguehm/go-hackernews-md). Funciona como PWA
instalable y como app Android con Capacitor.

El alcance es deliberadamente pequeño: **Tareas** y **Compras**. Las tareas
admiten un nivel de subtareas, orden manual y progreso. No incluye el lector de
Hacker News ni las vistas Markdown para KindleHome.

## Stack

- React + TypeScript + Vite.
- Tailwind CSS v4 + componentes shadcn/ui sobre Radix.
- Dexie/IndexedDB como base local.
- Motor de sincronización propio: outbox, ETag, `If-Match` y reconciliación.
- PWA con `vite-plugin-pwa`.
- Capacitor 8 para Android, con almacenamiento seguro, red y WorkManager.
- Vitest para pruebas de dominio y repositorios.

## Arranque

```bash
npm install
cp .env.example .env
npm run dev
```

La app pide una URL de servidor, usuario y contraseña. Por defecto apunta a
`https://hnmd.miguehm.com/v1`. Para desarrollo local:

```bash
# en el repo del backend
HASH=$(printf 'correct horse battery staple\n' | go run ./cmd/server hash-password)
PORT=8982 \
AUTH_MODE=dual \
AUTH_USERNAME=migue \
AUTH_PASSWORD_HASH="$HASH" \
JWT_SECRET="$(openssl rand -base64 32)" \
API_KEYS=testkey \
DATA_DIR=./data \
go run ./cmd/server

# en este repo
VITE_DEFAULT_BASE_URL=http://localhost:8982/v1 npm run dev
```

Entra con `migue` / `correct horse battery staple`.

El backend debe permitir el origen `http://localhost:5173` en `CORS_ORIGINS`
(es uno de los valores por defecto).

## Scripts

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con proxy `/v1` a `localhost:8982` |
| `npm run build` | Typecheck + build de producción |
| `npm test` | Pruebas con Vitest |
| `npm run preview` | Sirve el build, útil para probar la PWA |
| `npm run cap:sync` | Copia el build y plugins al proyecto Android |
| `npm run cap:open` | Abre Android Studio |

## Arquitectura

```text
src/
  app/            # bootstrap, router, layouts y providers
  components/     # UI shadcn, shell y navegación
  features/       # editores y filas de tareas/compras
  pages/          # pantallas: compras, tareas, ajustes, onboarding
  api/            # tipos del contrato, cliente HTTP y errores
  domain/         # entidades, dinero MXN, fechas, tags y selectores
  db/             # Dexie, mapeadores, repositorios y outbox
  sync/           # pull, push, conflictos, scheduler y estado
  platform/       # almacenamiento, red, background task y persistencia
  lib/            # utilidades (cn, ids, tema)
```

Los componentes no llaman a `fetch`. Las escrituras van primero a Dexie y a la
tabla `outbox`; el motor de sync se encarga del servidor. Las lecturas salen de
Dexie mediante live queries, así que la UI funciona sin red.

## Experiencia

- **Tema:** dropdown en la cabecera con `Sistema`, `Claro` y `Oscuro`; el modo
  sistema reacciona a `prefers-color-scheme`.
- **Detalle:** tocar una tarea o compra abre una vista de solo lectura con notas
  completas, fechas, revisión y estado de sync. `Editar` abre el formulario.
- **Subtareas:** una tarea principal muestra su progreso `hechas/total` y abre
  una vista scoped en `/todos/:id`. Ahí viven sus hijas, con filtros de estado,
  búsqueda, `+` para crear otra hija y acciones para moverlas o cambiarles el
  padre. Las subtareas nunca se mezclan con la lista principal.
- **Orden manual:** raíces y hermanas se ordenan por `position`; `Subir/Bajar`
  mueve la fila un paso visible y deshabilita el borde. Una tarea hecha se puede
  mover entre abiertas sin que el orden se reagrupe por estado.
- **Filtros:** se recuerdan `status` y `tag` por módulo (no la búsqueda). Incluye
  `Sin etiqueta` en tareas y compras.
- **Barra fija:** buscador, estados y tags quedan sticky al hacer scroll.
- **Alta rápida:** el botón de detalles de Compras abre el formulario con el
  texto que ya estaba escrito en el input rápido.
- **Tag heredado:** con un tag filtrado, las altas nuevas (tareas y compras)
  precargan ese tag. El quick add y el editor lo indican con un aviso discreto
  que permite quitarlo; si el texto ya trae un hashtag, no se duplica.
- **Sync silencioso:** la sincronización automática no lanza toasts; solo se
  muestra un indicador compacto si hay pendientes, offline o error.

## Idioma

La interfaz arranca en **inglés**. El español se puede elegir en Onboarding o
Ajustes y se guarda en `kh.language`. La moneda MXN se formatea como
`MX$1,234.50` en inglés y `$1,234.50` en español. Las fechas y cantidades usan
`en-US`/`es-MX` respectivamente.

La documentación (`README.md`, `DESIGN.md`, `PLAN.md`) sigue en español; su
traducción al inglés está registrada como deuda en `PLAN.md`.

## Sincronización

- **Pull:** `GET /v1/todos?status=all` y `GET /v1/shopping?status=all` con
  `If-None-Match`, paginación `next_offset` y snapshot completo.
- **Push de tareas:** crear con ID de cliente, actualizar/borrar/mover con
  `If-Match: "<revision>"`. El movimiento usa
  `POST /v1/todos/tasks/{id}/move` con `parent_id` y `position`.
- **Push de compras:** crear, editar y borrar con `If-Match`; `purchased` se
  envía con `PATCH` individual o con el lote de checkout.
- **Conflictos:** en `412` se relee el recurso y se reintenta una vez; si vuelve
  a fallar, gana el servidor y queda un registro en Ajustes → Conflictos.
- **Reintentos:** backoff exponencial para red, `429` y `5xx`; `401/403`
  pausan la cola y piden credenciales.
- **Disparadores:** arranque, reanudación, evento de red, debounce tras una
  mutación, intervalo de 60 s y WorkManager en Android.
- **Sin red:** los cambios se ven al instante y quedan marcados con un punto;
  se envían al recuperar conexión.
- **Avisos:** en Android se puede activar una notificación silenciosa de baja
  importancia para syncs en segundo plano; está desactivada por defecto.

El contrato se documenta en `openapi.yaml` 2.0.0 del backend. Puntos propios de
las tareas:

- Un solo nivel: el padre debe ser una tarea principal y una tarea con hijas no
  puede convertirse en subtarea.
- Máximo 100 subtareas por tarea.
- `position` es manual por grupo; el servidor renumera al crear, borrar o mover.
- Borrar una tarea con hijas devuelve `409 has_children`; hay que borrar las
  hijas primero.
- El `PATCH` no acepta `parent_id`; el cambio de padre siempre va por `move`.

Puntos propios de la lista de compras:

- Una sola lista global.
- Precios en **MXN**; `price_minor` es el importe total de la línea en centavos.
- `purchased`/`purchased_at`, no `checked`.
- Tags como pasillos; el primero agrupa.
- Bulk create (100) y bulk purchased (200) son idempotentes.

## PWA

```bash
npm run build
npm run preview
```

El build genera manifest, iconos, service worker y precache del shell. La API
no se cachea: los datos viven en Dexie. La app pide almacenamiento persistente
al arrancar y permite añadir desde el menú de compartir de Android
(`share_target` con `?text=`).

## Android

Requisitos: JDK 21 y Android SDK. El proyecto está en `android/`.

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

La app usa `https://localhost` como origen del WebView. Si el backend define
`CORS_ORIGINS`, incluye:

```text
https://localhost,capacitor://localhost
```

El APK de debug está listo para instalar con `adb install`. Para release hay
que crear un keystore y configurar `signingConfigs`; no se incluye ninguno.

El access token vive solo en memoria. El refresh token se guarda con
almacenamiento seguro respaldado por Keystore en Android y en `localStorage` en
web; en web caduca a los 7 días. `android:allowBackup` está desactivado para no
copiar credenciales. El plugin de notificaciones locales pide
`POST_NOTIFICATIONS` solo cuando se activan los avisos de sync.

La app renueva el access token automáticamente ante `401 token_expired`. Si el
refresh token se revoca o caduca, vuelve al login. En Ajustes → Dispositivos se
pueden crear y revocar tokens para el Kindle; el token se muestra una sola vez.

## Despliegue web

La opción recomendada es servir la app y la API bajo el mismo origen, para no
necesitar CORS en la web:

```caddyfile
hnmd.miguehm.com {
  handle /v1/* {
    reverse_proxy localhost:8982
  }
  handle /health {
    reverse_proxy localhost:8982
  }
  handle {
    root * /srv/kh-webpage
    try_files {path} /index.html
    file_server
  }
}
```

Con ese despliegue usa `VITE_DEFAULT_BASE_URL=/v1`. Si la web vive en otro
dominio, añade ese origen a `CORS_ORIGINS` del backend.

CSP recomendada en producción (no en Vite dev, para no romper HMR):

```text
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data:;
font-src 'self';
connect-src 'self' https://hnmd.miguehm.com;
manifest-src 'self';
worker-src 'self';
base-uri 'none';
object-src 'none';
frame-ancestors 'none';
```

El refresh token web vive en `localStorage`; la CSP reduce el riesgo de XSS.
El access token nunca se persiste.

## Verificación

```bash
npm test
npm run build
cd android && ./gradlew assembleDebug
```

También se probó el flujo real contra el backend 2.0.0: login JWT, refresh,
dispositivos, alta de compras, marcado de comprados, alta de tareas, subtareas,
orden manual, modo offline, reconexión y sincronización.

## Limitaciones conocidas

- Una sola lista de compras y moneda MXN fija (así lo define el backend).
- Las subtareas tienen un solo nivel y un máximo de 100 por tarea; no hay
  drag & drop, el orden se cambia con `Subir/Bajar`.
- El pull es snapshot completo; no hay delta con tombstones. Con 1.000 ítems
  es suficiente.
- WorkManager es best-effort: Doze, ahorro de batería o force-stop pueden
  retrasarlo. La sincronización al abrir la app sigue siendo la principal.
- El share target web funciona con `?text=`; recibir shares nativos en Android
  requeriría un plugin de intent adicional.
- La búsqueda no se persiste; solo `status` y `tag`.
- El refresh token web queda en `localStorage`; usa HTTPS, una CSP estricta y
  no instales scripts de terceros. El access token nunca se persiste.
- **A6 (deuda técnica diferida):** la retirada definitiva de `API_KEYS` y del
  modo `AUTH_MODE=dual` en hnmd queda pendiente; la web ya es JWT-only, pero el
  backend mantiene la compatibilidad temporal con clientes antiguos.
