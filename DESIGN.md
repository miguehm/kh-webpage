# Diseño — Kh

## Norte

**Libreta de mercado:** una herramienta cálida, directa y sin ruido. Se lee como
un recibo de papel, no como un panel de SaaS. La primera pantalla es la lista;
el gesto principal es añadir o marcar en un toque.

## Principios

1. **Contenido primero.** Sin hero, sin párrafos explicando la pantalla. El
   encabezado se comprime y la primera fila de contenido aparece arriba.
2. **Un acento.** Terracota para acciones y pendientes; verde oliva para lo
   completado. El resto es papel, tinta y grises cálidos.
3. **Filas de recibo.** Separadores finos, números tabulares, poca elevación.
   No se usan tarjetas dentro de tarjetas.
4. **Tipografía con carácter.** Instrument Serif para títulos y cifras grandes;
   sans del sistema para la interfaz. Los precios siempre en tabular.
5. **shadcn como base, no como tema.** Los primitivos son accesibles; los
   tokens, radios, tipografía y densidad son propios.

## Tokens

| Token | Claro | Oscuro |
|---|---|---|
| `background` | `#f6f1e7` papel | `#191714` |
| `foreground` | `#211d18` tinta | `#f2eadf` |
| `card` | `#fffaf1` | `#23201b` |
| `primary` | `#b94e35` terracota | `#d76a4f` |
| `accent` | `#4f6b4a` oliva | `#8fae86` |
| `muted-foreground` | `#766d61` | `#b7ada0` |
| `border` | `#dcd2c2` | `#3b352d` |

- Radios: 8 / 10 / 14 / 18 px.
- Sombra principal: `0 1px 2px rgb(33 29 24 / .06), 0 8px 24px rgb(33 29 24 / .05)`.
- Tipografía: `Instrument Serif` para display; `ui-sans-serif` para cuerpo.
- Espaciado base: 4 px; filas con 12–14 px verticales.
- Objetivos táctiles: mínimo 44 × 44 px; checkbox visual de 24 px dentro de un
  área de 44 px.

## Layout

- Mobile-first, ancho máximo 560 px, centrado.
- Cabecera: logo + eyebrow + título serif; acciones a la derecha.
- Barra inferior fija con tres destinos: Compras, Tareas, Ajustes.
- `safe-area-inset` respetado arriba y abajo.
- Añadido rápido como campo persistente en Compras; editor completo en sheet.
- Sheets inferiores con drag handle visual, máximo 92dvh y scroll interno.
- Los filtros son chips horizontales; el activo usa tinta sólida.
- Los tags de sección van en mayúsculas pequeñas con tracking; los tags de fila
  van en minúsculas y sin caja para no competir.

## Componentes

- **Button:** `default`, `secondary`, `outline`, `ghost`, `destructive`,
  `accent`, `link`; tamaños 44/36/48 px.
- **Checkbox:** Radix, borde 2 px, cuadrado redondeado; al marcar, oliva.
- **Sheet:** Radix Dialog; overlay con blur ligero; contenido con animación de
  entrada de 200 ms.
- **Badge:** para fecha, conteo y estado; nunca para acciones. El progreso de
  subtareas usa `ListTree` y `hechas/total`, y es tocable para abrir el scope.
- **Menú de fila:** botón `⋯` de 44 px con acciones de tarea; no reemplaza el
  toque de la fila, que sigue abriendo el detalle.
- **Progress:** 8 px, oliva, sin etiqueta interna.
- **EmptyState:** icono en círculo, título serif, una frase y una acción.
- **SyncBanner:** una sola línea; offline en gris, error en rojo, sync en
  terracota. No bloquea la lista.

## Movimiento

- 150–200 ms, `ease-out` o `cubic-bezier(0.22, 1, 0.36, 1)`.
- El check cambia de color y escala; no hay rebotes.
- El sheet entra desde abajo; el overlay aparece con fade.
- Respetar `prefers-reduced-motion` en una iteración posterior.

## Accesibilidad

- Contraste mínimo AA; el texto muted no se usa para información crítica.
- Todos los controles tienen nombre accesible (`aria-label` o `Label`).
- Foco visible con anillo terracota.
- No se usan divs clicables: fila y checkbox son botones reales.
- Los formularios usan `input` con `id` y `Label`.
- Precios y cantidades con `font-variant-numeric: tabular-nums`.

## Interacciones añadidas

- Dropdown de tema en la cabecera: icono compacto, menú de 3 opciones con check.
- Sheet de detalle: lectura sin formulario, acciones separadas y nota completa.
- Barra sticky de búsqueda/filtros: fondo papel translúcido, borde inferior sutil,
  sin sombra fuerte; se mantiene por debajo de la bottom nav.
- Filtro `Sin etiqueta` como chip con icono de tag, discreto frente a los tags.
- Sync silencioso: pill compacta solo si hay pendientes/offline; errores con
  banner y reintento.
- Scope de subtareas: ruta `/todos/:id`, cabecera con Atrás y el título del
  padre, chips `Todas/Abiertas/Hechas/Por vencer/Vencidas` con contadores
  scoped, tags ocultos y `+` que crea una hija. La lista principal nunca muestra
  hijas; el badge de progreso es el atajo.
- Orden manual: `Subir/Bajar` siempre visibles y con el borde deshabilitado. El
  movimiento se calcula sobre la lista visible, así que una vecina oculta por
  filtro no convierte la acción en un no-op.
- El borrado de una tarea con hijas se bloquea con aviso; el backend también
  responde `409 has_children`.

## Lo que se evita

- El tema slate/zinc por defecto de shadcn.
- Tarjetas con sombras fuertes o bordes de colores.
- Gradientes, glassmorphism o ilustraciones decorativas.
- Un hero en una pantalla de herramienta.
- Mezclar terracota y oliva en el mismo botón.
- Texto de relleno en los estados vacíos: cada uno dice qué hacer.
