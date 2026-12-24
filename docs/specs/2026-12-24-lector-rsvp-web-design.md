# Lector RSVP — diseño (sitio web)

Fecha: 2026-12-24 · Estado: aprobado por fases

## Objetivo

Un lector de lectura rápida tipo Spritz que funciona en el navegador: muestra el texto palabra por
palabra en un punto fijo y resalta la letra de reconocimiento óptimo (ORP), que siempre cae en la
misma columna para que el ojo no tenga que moverse. Público y compartible por enlace.

## Decisiones de arquitectura

- **Sitio estático en GitHub Pages** (`https://alejjoalva.github.io/lector-rsvp/`), desde la rama `main`.
- **JavaScript puro con módulos ES, sin paso de compilación.** El código del repositorio es exactamente
  el que se ejecuta. Las bibliotecas de terceros (fases 3+) se copian dentro de `vendor/`, sin CDN.
- **Todo ocurre en el navegador.** Ningún texto se envía a un servidor; el progreso se guarda en
  `localStorage` del propio navegador.
- **La lógica vive en funciones puras** (`js/motor.js`), con pruebas en Node (`node --test`), separadas de
  la interfaz (`js/app.js`). Así cada fase reutiliza el motor sin tocarlo.
- Si una fase futura llegara a necesitar servidor, el mismo repositorio se conecta a Vercel.

## Fases

1. **Motor lector**: pegar texto → RSVP + ORP. *(este documento la detalla)*
2. **Archivos .txt y .md**: abrir o arrastrar; recordar la palabra donde se quedó cada documento.
3. **PDF, DOCX, EPUB** en el navegador (pdf.js, mammoth, lectura de ZIP), con limpieza de guiones de
   corte, números de página y encabezados repetidos.
4. **Claude Code**: comando `/leer` que abre el sitio con la última respuesta en el fragmento de la URL
   (`#texto=…`, nunca sale del equipo). Después, opcional: automático con interruptor (hook `Stop`).
5. **Sitios web abiertos**: marcador (bookmarklet) que lee la selección o el artículo de la página.
6. **Extensión de Firefox** (opcional): solo si el marcador se queda corto.
7. **Pulido**: celular, temas, historial, estadísticas.

## Fase 1 — detalle

### Motor (`js/motor.js`)

- `tokenizar(texto)` → lista de fichas `{ texto, pausa }`, donde `pausa` es `null`, `"coma"`, `"oracion"`
  o `"parrafo"`. Separa por espacios; un salto de línea doble marca fin de párrafo. Las palabras de más
  de 13 letras se parten en trozos con guion.
- `indiceOrp(palabra)` → posición de la letra a resaltar. Se ignora la puntuación inicial y final para
  medir la longitud: 1 → 1.ª, 2–5 → 2.ª, 6–9 → 3.ª, 10–13 → 4.ª, 14+ → 5.ª.
- `duracion(ficha, ppm)` → milisegundos: base `60000/ppm`, ×1.25 si la palabra tiene 7–9 letras y ×1.5 si
  tiene 10 o más; se suma una base extra por coma (+0.5), fin de oración (+1) o párrafo (+1.5).
- `factorArranque(n)` → las primeras palabras tras pulsar «iniciar» van más lento y aceleran hasta el
  ritmo elegido.
- `inicioOracion(fichas, i)` / `siguienteOracion(fichas, i)` → saltos por oración.
- `tiempoRestante(fichas, i, ppm)` → milisegundos hasta el final.

### Interfaz (`index.html`, `css/estilos.css`, `js/app.js`)

- Área para pegar texto + botón «Leer». Trae un texto de ejemplo para probar al instante.
- Visor: la palabra en una rejilla de tres columnas (antes · letra ORP · después) con proporción fija,
  de modo que la letra roja queda siempre en la misma columna, marcada por dos líneas guía.
- Controles: `Espacio` iniciar/pausar · `←/→` palabra · `Shift+←/→` oración · `↑/↓` ±25 ppm ·
  `Esc` volver al texto. Botones equivalentes para pantallas táctiles.
- Barra de progreso arrastrable; contador de palabras y tiempo restante.
- En pausa se muestra la oración completa con la palabra actual resaltada.
- Tema oscuro; velocidad inicial 300 ppm (rango 100–1000), recordada entre visitas.

### Pruebas

- `node --test tests/` cubre tokenización, índice ORP, duraciones, saltos de oración y tiempo restante.
- Prueba manual en Firefox (local y en GitHub Pages): ritmo, tamaño, posición de la letra roja.

### Criterio de cierre

El usuario lee un texto pegado de principio a fin, puede pausar, retroceder y cambiar la velocidad, y
decide si se ajustan la tabla ORP, los tiempos o la apariencia antes de la Fase 2.
