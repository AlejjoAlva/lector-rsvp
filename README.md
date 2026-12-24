# Lector RSVP

Lectura rápida palabra por palabra en el navegador. Cada palabra aparece en el mismo punto de la
pantalla y una de sus letras —el **punto óptimo de reconocimiento** (ORP)— se pinta de rojo y queda
siempre en la misma columna, para que la vista no tenga que moverse.

**Úsalo aquí:** https://alejjoalva.github.io/lector-rsvp/

Todo ocurre en tu navegador: el texto no se envía a ningún servidor. La velocidad y la posición de
lectura se guardan solo en tu propio navegador.

## Atajos

| Tecla | Acción |
|---|---|
| `Espacio` (o tocar la palabra) | Iniciar / pausar |
| `←` `→` | Palabra anterior / siguiente |
| `Shift` + `←` `→` | Oración anterior / siguiente |
| `↑` `↓` | ±25 palabras por minuto |
| `Esc` | Volver al texto |
| `Ctrl` + `Enter` (en el texto) | Empezar a leer |

## Cómo funciona

- **Letra ORP** según la longitud de la palabra, sin contar la puntuación: 1 letra → 1.ª, 2–5 → 2.ª,
  6–9 → 3.ª, 10–13 → 4.ª, 14 o más → 5.ª.
- **Tiempo por palabra**: `60000 / ppm` milisegundos, ×1,25 para palabras de 7–9 letras y ×1,5 para
  10 o más; pausa extra en comas (+0,5), fin de oración (+1) y fin de párrafo (+1,5).
- Las palabras se muestran siempre enteras (14 letras o más: ×1,75); si una no cabe, se reduce la letra
  solo para ella. Las primeras palabras tras iniciar van más lento y aceleran hasta la velocidad elegida.
- Las palabras anteriores y siguientes se ven en la misma línea, muy tenues, para dar contexto.
- Velocidad inicial: 400 palabras por minuto (rango 100–1000).
- Al pausar se muestra la oración completa, para recuperar el contexto.

La investigación sugiere que la comprensión se mantiene razonablemente hasta unas 300–350 palabras por
minuto y cae por encima; conviene subir poco a poco y pausar cuando se pierda el hilo.

## Compatibilidad

HTML, CSS y JavaScript estándar: Chrome, Edge, Brave, Opera, Firefox y Safari (escritorio y celular) de
los últimos años. Probado a fondo en el motor de Chromium.

## Desarrollo

JavaScript puro con módulos ES, sin compilación: lo que está en el repositorio es lo que se ejecuta.

```
index.html          página
css/estilos.css     estilos
js/motor.js         lógica pura (tokenizar, ORP, tiempos) — probada
js/app.js           interfaz
tests/              pruebas del motor (node --test)
docs/specs/         diseño y hoja de ruta por fases
```

```bash
npm test          # pruebas del motor (Node 20+)
npm run servir    # sirve el sitio en http://localhost:8080
```

## Hoja de ruta

1. ✅ Motor lector: pegar texto y leer (con ajustes: 400 ppm, palabras enteras, vecinas tenues).
2. Archivos `.txt` y `.md`, recordando dónde quedaste.
3. PDF, DOCX y EPUB en el navegador.
4. Leer las respuestas de Claude Code.
5. Marcador para leer la página web abierta o el texto seleccionado.
6. Extensión de navegador (opcional).
7. Pulido: celular, temas, historial.

## Licencia

MIT
