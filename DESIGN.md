# Diseño — Kh

## Norte

**Libreta de mercado:** una herramienta cálida, directa y sin ruido. Se lee como
un recibo de papel, no como un panel de SaaS. La primera pantalla es la lista;
el gesto principal es añadir o marcar en un toque.

## Principios

1. **Contenido primero.** Sin hero, sin párrafos explicando la pantalla. La
   cabecera es compacta y la primera fila de contenido aparece arriba.
2. **Un acento.** Terracota para acciones y pendientes; verde oliva para lo
   completado. El resto es papel, tinta y grises cálidos.
3. **Filas de recibo.** Separadores finos, números tabulares, poca elevación.
   No se usan tarjetas dentro de tarjetas.
4. **Tipografía con carácter.** Instrument Serif para títulos y cifras grandes;
   sans del sistema para la interfaz (no se carga Inter ni otra webfont de
   cuerpo). Los precios siempre en tabular.
5. **shadcn como base, no como tema.** Los primitivos son accesibles; los
   tokens, radios, tipografía y densidad son propios.
6. **Un patrón por problema.** Si dos pantallas resuelven lo mismo (filtrar,
   confirmar, marcar la opción elegida), usan el mismo componente.

## Tokens

| Token | Claro | Oscuro |
|---|---|---|
| `background` | `#f6f1e7` papel | `#191714` |
| `foreground` | `#211d18` tinta | `#f2eadf` |
| `card` | `#fffaf1` | `#23201b` |
| `primary` | `#aa472f` terracota | `#d76a4f` |
| `accent` | `#4f6b4a` oliva | `#8fae86` |
| `muted-foreground` | `#6b6256` | `#b7ada0` |
| `border` | `#dcd2c2` | `#3b352d` |
| `control` | `#8f8474` | `#7a7062` |

- Contraste verificado: `primary` y `muted-foreground` ≥ 4.5:1 sobre
  `background`, `card` y `secondary`; `control` ≥ 3:1 sobre `card` (WCAG
  1.4.11). `border` es solo para separadores, nunca para el contorno de un
  control interactivo.
- Radios: 8 / 10 / 14 / 18 px (`sm` / `md` / `lg` / `xl`). Sin valores
  arbitrarios: checkbox `sm`, sheet `xl` arriba.
- Elevación: las listas y tarjetas usan borde, no sombra. `shadow-soft` solo en
  superficies flotantes (menús, sheets, toasts).
- Espaciado base: 4 px; filas con 12–14 px verticales.
- Objetivos táctiles: mínimo 44 × 44 px. Si el elemento visual es más pequeño
  (chip de 32 px, checkbox de 24 px), el área táctil se extiende hasta 44 px.

### Escala tipográfica

| Rol | Clase | Uso |
|---|---|---|
| Display | `font-display text-4xl` | Título de página |
| Título de sheet | `font-display text-3xl` | `SheetTitle` |
| Cifra | `tabular text-3xl font-semibold` | Total estimado |
| Cuerpo de fila | `text-[15px] font-medium` | Título de tarea/compra |
| Cuerpo | `text-sm` | Texto, descripciones |
| Meta | `text-xs` | Fecha, cantidad, tags de fila, ayudas |
| Overline | `.text-overline` | Rótulos de sección, labels, eyebrow |

- `.text-overline` = 11 px, semibold, mayúsculas, tracking `0.14em`, color
  muted. Es la única variante de rótulo en mayúsculas.
- Nada por debajo de 11 px. Los chips usan `text-xs`.

## Layout

- Mobile-first, ancho máximo 560 px, centrado. Los sheets respetan el mismo
  ancho máximo en tablet y escritorio.
- Cabecera compacta: icono de la app + eyebrow en una línea, título serif
  debajo y acciones a la derecha. La cabecera se desplaza con el contenido; lo
  que queda fijo es la barra de búsqueda/filtros.
- Barra inferior fija con tres destinos: Compras, Tareas, Ajustes.
- `safe-area-inset` respetado arriba y abajo.
- Añadido rápido como campo persistente en Compras; editor completo en sheet.
  Se guarda con Enter; con texto aparece dentro del campo un icono `↵` (44 px
  de toque) para guardar con el dedo. No lleva botón `+` propio: el FAB es el
  único `+` de la pantalla. Tras guardar, el foco vuelve al campo para anotar
  en ráfaga.
- Alta con FAB: cada pantalla de lista (Compras, Tareas, scope de subtareas)
  tiene un único botón flotante `+` abajo a la derecha, en la zona del pulgar.
  La cabecera no lleva botón de alta. El FAB abre el editor completo; en
  Compras el añadido rápido sigue siendo el atajo de un toque y el estado vacío
  conserva su acción. Ajustes y Onboarding no tienen FAB.
- Sheets inferiores con drag handle visual, máximo 92dvh y scroll interno.
- Los tags de sección van como overline; los tags de fila van en minúsculas y
  sin caja para no competir.

## Filtros

Un solo modelo en Compras, Tareas y el scope de subtareas:

- Orden: `Abiertas · Hechas (Compradas) · Todas · Por vencer · Vencidas`.
- Todos los chips de estado muestran contador, calculado sobre la base filtrada
  por tag y búsqueda (en Tareas, solo raíces o solo hijas del scope).
- Por defecto: `Abiertas` en Compras y Tareas, con `status + tag` persistidos.
  El scope de subtareas abre en `Todas` (es una checklist del padre) y no
  persiste: cada padre empieza limpio.
- Chip activo (estado o tag): tinta sólida (`bg-foreground text-background`).
  Inactivo: borde `control`/`border` y texto muted. Un solo componente `Chip`.
- Estados y tags van cada uno en una fila con scroll horizontal; el chip
  cortado en el borde indica que hay más.
- `Limpiar` solo aparece si algo difiere del estado por defecto.

## Componentes

- **Button:** `default`, `secondary`, `outline`, `ghost`, `destructive`,
  `accent`, `link`; tamaños 44/36/48 px. `sm` (36 px) solo con área táctil
  extendida o dentro de un contenedor que ya da 44 px.
- **IconButton:** botón de icono de 44 px con `aria-label` obligatorio.
- **Fab:** 56 × 56 px, `rounded-xl`, `bg-primary`, icono `+`, `shadow-soft`
  (superficie flotante) y `aria-label` igual al título del editor que abre.
  Se alinea a la columna de 560 px, 16 px por encima de la barra inferior y del
  `safe-area`. `z-40`: sobre la barra de filtros, bajo sheets y menús. Se oculta
  (con `inert`) mientras hay un sheet abierto o el teclado en pantalla está
  visible. En el DOM va justo después de la cabecera.
- **Chip:** filtro conmutables con `aria-pressed`; visual de 32 px, área de
  44 px.
- **Checkbox:** Radix, borde 2 px en `control`; al marcar, oliva. Las filas usan
  el mismo componente (o `role="checkbox"` + `aria-checked`), nunca una copia.
- **Sheet:** Radix Dialog; overlay con blur ligero; entrada y salida de 200 ms.
  Botón cerrar de 44 px.
- **ConfirmSheet:** confirmación para acciones destructivas que no se pueden
  deshacer (vaciar comprados, borrar datos locales, revocar dispositivo, cerrar
  todas las sesiones). Nunca `window.confirm`.
- **Badge:** para fecha, conteo y estado; no es interactivo por sí mismo. El
  progreso de subtareas es un botón de 44 px que contiene un badge `ListTree`
  `hechas/total` y abre el scope.
- **Menú de fila:** botón `⋯` de 44 px con acciones de tarea; no reemplaza el
  toque de la fila, que sigue abriendo el detalle.
- **SettingsRow:** variantes `nav` (abre un sheet, lleva chevron), `toggle`
  (switch, sin chevron), `action` (ejecuta, sin chevron) y `destructive`
  (texto destructivo, abre `ConfirmSheet`).
- **Selección de opción:** una lista con `Check` a la derecha (menú de tema,
  idioma). Las pills sólidas quedan solo para chips.
- **Progress:** 8 px, oliva, sin etiqueta interna; lleva `aria-label`.
- **EmptyState:** icono en círculo, título serif, una frase y una acción.
- **SyncBanner:** una sola línea con `role="status"`; offline en gris, error en
  rojo, sync en terracota. No bloquea la lista.

## Feedback

- Toast solo para errores, para ofrecer `Deshacer` y para resultados que no se
  ven en pantalla (exportar, copiar, token creado, sync manual).
- Sin toast de éxito en acciones cuyo efecto ya es visible: marcar, mover,
  añadido rápido, guardar un editor.
- Borrar un elemento no pide confirmación: se deshace desde el toast.
- Validación de formularios junto al campo (`aria-invalid` +
  `aria-describedby`), no en toast.
- Cerrar un editor con cambios sin guardar pide confirmación.

## Movimiento

- 150–200 ms, `ease-out` o `cubic-bezier(0.22, 1, 0.36, 1)`.
- El check cambia de color y escala; no hay rebotes.
- El sheet entra desde abajo y sale hacia abajo; el overlay aparece con fade.
- `prefers-reduced-motion: reduce` desactiva animaciones, transiciones de
  escala y spinners decorativos.

## Accesibilidad

- Contraste mínimo AA; el texto muted no se usa para información crítica.
- Todos los controles tienen nombre accesible (`aria-label` o `Label`); el
  `aria-label` no repite el texto visible.
- Foco visible con anillo terracota.
- No se usan divs clicables: fila y checkbox son botones reales.
- Los formularios usan `input` con `id` y `Label`; los campos sin label visible
  (búsqueda, añadido rápido) llevan `aria-label`.
- Estado que solo se muestra con color o forma (punto de pendiente de sync)
  tiene texto `sr-only`.
- Precios y cantidades con `font-variant-numeric: tabular-nums`.

## Interacciones añadidas

- Dropdown de tema en la cabecera: icono compacto, menú de 3 opciones con check.
  Ajustes abre la misma elección en un sheet; no cicla con cada toque.
- Sheet de detalle: lectura sin formulario, acciones separadas y nota completa.
  Cada dato aparece una sola vez; revisión, moneda y fechas de creación o
  edición van en un bloque `Avanzado` plegado.
- Barra sticky de búsqueda/filtros: fondo papel translúcido, borde inferior sutil,
  sin sombra fuerte; se mantiene por debajo de la bottom nav.
- Filtro `Sin etiqueta` como chip con icono de tag, discreto frente a los tags.
- Sync silencioso: pill compacta solo si hay pendientes/offline; errores con
  banner y reintento.
- Scope de subtareas: ruta `/todos/:id`, cabecera con Atrás y el título del
  padre, chips con contadores scoped (ver Filtros), tags ocultos y `+` que crea
  una hija. La lista principal nunca muestra hijas; el botón de progreso es el
  atajo.
- Orden manual: `Subir/Bajar` viven en el menú `⋯` de cada fila y siempre están
  presentes, deshabilitados en el borde (o ambos si la lista visible tiene un
  solo elemento). El movimiento se calcula sobre la lista visible, así que una
  vecina oculta por filtro no convierte la acción en un no-op.
- El borrado de una tarea con hijas se bloquea con aviso; el backend también
  responde `409 has_children`.

## Lo que se evita

- El tema slate/zinc por defecto de shadcn.
- Tarjetas con sombras fuertes o bordes de colores.
- Gradientes, glassmorphism o ilustraciones decorativas.
- Un hero en una pantalla de herramienta.
- Mezclar terracota y oliva en el mismo botón.
- Texto de relleno en los estados vacíos: cada uno dice qué hacer.
- Datos técnicos (UUIDs, revisiones, contadores crudos del servidor) a la vista
  sin un bloque `Avanzado` o de diagnóstico.
