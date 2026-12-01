# AGENTS.md — Kh

Cliente offline-first para las tareas y la lista de compras de hnmd. PWA con
React/Vite y app Android con Capacitor.

## Gates

Ejecutar antes de cerrar cualquier cambio de código:

```bash
npm run lint
npm test
npm run build
```

Para cambios que toquen la app Android:

```bash
npm run android:build
```

Verificación manual mínima:

- `/todos` no muestra subtareas.
- El badge de progreso abre `/todos/:id`.
- El FAB `+` dentro del scope crea una hija del padre, no una raíz.
- El FAB no tapa el `⋯` de la última fila y se oculta con el teclado abierto.
- `Subir/Bajar` cambia el orden visible y deshabilita el borde.
- Offline: crear, mover y marcar; al reconectar no quedan ops pendientes.
- Controles táctiles ≥ 44 px y foco visible; modo oscuro legible.
- Acciones destructivas irreversibles piden `ConfirmSheet`; borrar un elemento
  ofrece `Deshacer`.

## Invariantes

1. **La lista principal solo muestra raíces.** `filterTodos` sin `parentId`
   filtra `parent_id === null`. Los contadores, chips de tags y estados vacíos
   de `/todos` también se calculan solo con raíces.
2. **El scope es una ruta.** `/todos/:taskId` lista las hijas directas de una
   tarea principal. Un deep link a una hija redirige al scope de su padre.
3. **Orden manual.** Raíces y hermanas se ordenan por `position`; Open/Done es
   un filtro, nunca una sección. El desempate es `created_at` y luego `id`.
4. **Mover usa la lista visible.** `visibleMoveTarget` traduce el vecino visible
   al índice del grupo completo. No calcular el destino con el índice crudo de
   la tarea o un movimiento puede parecer un no-op por tareas ocultas.
5. **Un solo nivel.** El padre debe ser raíz; una tarea con hijas no se puede
   mover bajo otra. Máximo 100 hijas.
6. **Borrar un padre con hijas se bloquea.** La UI avisa y el backend responde
   `409 has_children`. El sync revierte el overlay `deleted` si el servidor
   rechaza el borrado.
7. **Mover siempre con `If-Match`.** `PATCH` no acepta `parent_id`; el cambio de
   padre va por `POST /todos/tasks/{id}/move` con `parent_id` y `position`.
8. **Un solo op `move` por tarea.** Si hay un `create` pendiente se actualiza su
   `parent_id`; solo se encola un move cuando la posición final no es la cola.
9. **Reindexado optimista.** `moveTodoLocal` reindexa los grupos viejo y nuevo y
   escribe `overlay.position` en las hermanas afectadas. El pull limpia esos
   overlays cuando la cola está vacía.
10. **Offline-first.** Las escrituras van primero a Dexie y al outbox; los
    componentes no llaman a `fetch`. El access token no se persiste.
11. **Compatibilidad.** Si `todos.schema < 2`, la UI oculta jerarquía y orden
    manual. El backend de referencia es hnmd 2.0.0.
12. **i18n.** Toda cadena nueva va en `src/i18n/locales/en.ts` y `es.ts`; el test
    de paridad debe pasar.
13. **Un patrón por problema.** Filtros con `Chip`, confirmaciones con
    `ConfirmSheet`, rótulos con `.text-overline`, selección con `Check`. Ver
    `DESIGN.md` (Filtros, Componentes, Feedback) antes de crear una variante.

## Convenciones

- Conventional Commits: `feat(scope): ...`, `fix(scope): ...`, `docs: ...`,
  `chore(release): ...`.
- Documentación en español; la traducción al inglés sigue como deuda en
  `PLAN.md`.
- No añadir dependencias si una utilidad pequeña del proyecto resuelve el caso.
