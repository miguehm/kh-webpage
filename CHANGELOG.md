# Changelog

Todas las fechas usan ISO 8601. El proyecto sigue SemVer para la app web/Android.

## [Sin publicar]

### Cambiado

- Auditoría de UI (F21–F26): modelo único de filtros (`Abiertas · Hechas ·
  Todas · Por vencer · Vencidas`) con contadores en Compras, Tareas y scope.
- Cabecera compacta; chips de estado y tags en una fila desplazable; un solo
  alta por pantalla en Compras.
- Sheets con ancho máximo de 560 px, animación de salida y cerrar de 44 px.
- Detalle sin datos duplicados; revisión, moneda y fechas técnicas en
  `Avanzado`. Diagnóstico del backend plegado en Ajustes.
- Ajustes: filas `nav/toggle/action/destructive`; tema e idioma con la misma
  lista de selección; cuenta y servidor en una sola fila.
- Toasts solo para errores, deshacer y resultados no visibles.
- Tokens con contraste AA: `primary #aa472f`, `muted #6b6256` y `control` para
  bordes de checkbox e inputs. Sin Inter.

### Añadido

- Botón flotante (`Fab`) como único alta en Compras, Tareas y subtareas; se
  oculta con un sheet abierto o el teclado visible. La cabecera ya no lleva
  botón de alta.
- El añadido rápido de Compras pierde su botón `+`: se guarda con Enter o con
  un icono `↵` dentro del campo, y el foco vuelve al campo para anotar en
  ráfaga.
- `Chip`, `IconButton`, `ConfirmSheet`, `AppToaster`, `useDiscardGuard` y
  `useTodoActions`.
- Confirmación para vaciar comprados, borrar datos locales, revocar
  dispositivos y cerrar todas las sesiones (sin `window.confirm`).
- Validación inline en el editor de compras y aviso al cerrar un editor con
  cambios sin guardar. Aviso de límite de 10 tags. Unidades traducidas.
- Accesibilidad: objetivos táctiles de 44 px, `role="checkbox"` real en filas,
  `aria-pressed` en chips, `role="status"` en el banner de sync, `sr-only` para
  el punto de pendiente, `prefers-reduced-motion`.

### Corregido

- El scope mostraba «Nueva subtarea» como título mientras cargaba.
- `Hacer tarea principal` usaba el mismo icono que `Subir`.
- La versión en Ajustes estaba fija en 0.3.0; ahora sale de `package.json`.
- El eyebrow de Ajustes en español mostraba «Kh».
- El orden de tags usaba siempre el locale `es`.

## [0.4.0] — 2026-11-30

### Añadido

- Subtareas de un nivel (`parent_id`, `position`, `children_*`) contra hnmd
  2.0.0.
- Vista scoped en `/todos/:taskId` con chips de estado, búsqueda, tags ocultos,
  botón Atrás y `+` que crea una hija del padre.
- Badge de progreso `hechas/total` en la lista principal y acceso al scope.
- Menú de acciones por fila: abrir subtareas, añadir subtarea, subir/bajar,
  hacer subtarea, cambiar de padre, hacer tarea principal, editar y borrar.
- Orden manual por `position` para raíces y hermanas; Open/Done deja de ser una
  sección.
- Tags de una nueva subtarea precargados desde el padre y el filtro activo,
  editables y limitados a 10.
- Back de Android vuelve a `/todos` desde el scope.

### Corregido

- Mover una subtarea hecha entre abiertas ya cambia el orden visible.
- `Subir/Bajar` calcula el destino con la lista visible, no con todas las
  hermanas, para que una tarea oculta por filtro no convierta la acción en un
  no-op.
- Un `409 has_children` al borrar una raíz restaura la fila local en vez de
  dejarla oculta.
- El undo de una tarea borrada restaura su posición original y limpia el op de
  borrado pendiente.

### Cambiado

- El pull guarda `todos.schema`; con un servidor anterior a 2.0.0 la UI oculta
  jerarquía y orden manual.
- La lista principal y sus contadores ignoran las subtareas.
