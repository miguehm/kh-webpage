# Changelog

Todas las fechas usan ISO 8601. El proyecto sigue SemVer para la app web/Android.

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
