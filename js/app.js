// Interfaz del lector: conecta la página con el motor (js/motor.js).
import {
  tokenizar, indiceOrp, duracion, factorArranque,
  inicioOracion, siguienteOracion, tiempoRestante,
} from './motor.js';

const CLAVE_PPM = 'lector-rsvp:ppm';
const CLAVE_ULTIMO = 'lector-rsvp:ultimo';
const PPM_MIN = 100, PPM_MAX = 1000, PASO_PPM = 25;

const TEXTO_EJEMPLO = `Bienvenido al lector rápido. Cada palabra aparece en el mismo lugar de la pantalla, y una de sus letras se pinta de rojo: es el punto óptimo de reconocimiento. Mantén la vista fija en esa letra y deja que las palabras lleguen a ti.

Pulsa la barra espaciadora para iniciar o pausar. Las flechas izquierda y derecha mueven una palabra; con Shift, una oración completa. Las flechas arriba y abajo cambian la velocidad.

Empieza despacio, alrededor de trescientas palabras por minuto, y sube poco a poco. Si sientes que perdiste el hilo, pausa: verás la oración completa debajo. Para leer tu propio texto, pulsa Escape o «Cambiar texto» y pega lo que quieras.`;

const $ = sel => document.querySelector(sel);
const ui = {
  editor: $('#editor'), lector: $('#lector'), entrada: $('#entrada'), conteo: $('#conteo'),
  btnLeer: $('#btn-leer'), btnTexto: $('#btn-texto'), visor: $('#visor'),
  antes: $('#palabra .antes'), foco: $('#palabra .foco'), despues: $('#palabra .despues'),
  contexto: $('#contexto'), progreso: $('#progreso'), estado: $('#estado'),
  palabra: $('#palabra'), btnPlay: $('#btn-play'), ppm: $('#ppm'), ppmValor: $('#ppm-valor'),
};

const estado = {
  fichas: [],
  i: 0,
  reproduciendo: false,
  ppm: leerNumero(CLAVE_PPM, 400),
  temporizador: null,
  desdeInicio: 0, // palabras mostradas desde que se pulsó «iniciar» (para el arranque gradual)
};

function leerNumero(clave, porDefecto) {
  const n = Number(localStorage.getItem(clave));
  return Number.isFinite(n) && n >= PPM_MIN && n <= PPM_MAX ? n : porDefecto;
}

// ---------- Pintar ----------

const VECINAS = 8; // palabras tenues a cada lado; lo que no cabe en la ventana se recorta

/** Span de texto tenue con las palabras vecinas (decorativo: los lectores de pantalla lo ignoran). */
function vecinas(desde, hasta, lado) {
  const textos = estado.fichas.slice(Math.max(0, desde), Math.max(0, hasta)).map(f => f.texto).join(' ');
  const span = document.createElement('span');
  span.className = 'vecinas';
  span.setAttribute('aria-hidden', 'true');
  span.textContent = textos ? (lado === 'antes' ? textos + ' ' : ' ' + textos) : '';
  return span;
}

function pintarPalabra() {
  const ficha = estado.fichas[estado.i];
  if (!ficha) return;
  const letras = [...ficha.texto];
  const k = indiceOrp(ficha.texto);
  const propiaAntes = Object.assign(document.createElement('span'), { textContent: letras.slice(0, k).join('') });
  const propiaDespues = Object.assign(document.createElement('span'), { textContent: letras.slice(k + 1).join('') });
  ui.antes.replaceChildren(vecinas(estado.i - VECINAS, estado.i, 'antes'), propiaAntes);
  ui.foco.textContent = letras[k] ?? '';
  ui.despues.replaceChildren(propiaDespues, vecinas(estado.i + 1, estado.i + 1 + VECINAS, 'despues'));
  ajustarTamano(propiaAntes, propiaDespues);
}

/** Las palabras se muestran siempre enteras: si una no cabe en su lado, se reduce la letra solo para ella. */
function ajustarTamano(propiaAntes, propiaDespues) {
  ui.palabra.style.setProperty('--escala', 1);
  const margen = 0.85; // deja libre el borde, donde las vecinas se desvanecen
  const escala = Math.min(
    1,
    (ui.antes.clientWidth * margen) / (propiaAntes.offsetWidth || 1),
    (ui.despues.clientWidth * margen) / (propiaDespues.offsetWidth || 1),
  );
  if (escala < 1) ui.palabra.style.setProperty('--escala', escala.toFixed(3));
}

function pintarEstado() {
  const total = estado.fichas.length;
  ui.progreso.max = Math.max(0, total - 1);
  ui.progreso.value = estado.i;
  const restante = tiempoRestante(estado.fichas, estado.i, estado.ppm);
  ui.estado.textContent =
    `Palabra ${(estado.i + 1).toLocaleString('es')} de ${total.toLocaleString('es')} · quedan ${formatoTiempo(restante)}`;
  ui.ppm.value = estado.ppm;
  ui.ppmValor.textContent = estado.ppm;
  ui.btnPlay.textContent = estado.reproduciendo ? '⏸' : '▶';
  ui.btnPlay.setAttribute('aria-label', estado.reproduciendo ? 'Pausar' : 'Iniciar');
}

function pintarContexto() {
  ui.contexto.replaceChildren();
  if (estado.reproduciendo || !estado.fichas.length) return;
  const ini = inicioOracion(estado.fichas, estado.i);
  const fin = siguienteOracion(estado.fichas, estado.i);
  const hasta = fin > ini ? fin : estado.fichas.length;
  for (let k = ini; k < hasta; k++) {
    const texto = estado.fichas[k].texto;
    const nodo = k === estado.i ? Object.assign(document.createElement('mark'), { textContent: texto }) : document.createTextNode(texto);
    ui.contexto.append(nodo, ' ');
  }
}

function pintar() {
  pintarPalabra();
  pintarEstado();
  pintarContexto();
}

function formatoTiempo(ms) {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- Reproducción ----------

function programar() {
  clearTimeout(estado.temporizador);
  if (!estado.reproduciendo) return;
  const ficha = estado.fichas[estado.i];
  const espera = duracion(ficha, estado.ppm) * factorArranque(estado.desdeInicio);
  estado.temporizador = setTimeout(avanzar, espera);
}

function avanzar() {
  if (estado.i >= estado.fichas.length - 1) {
    pausar();
    return;
  }
  estado.i++;
  estado.desdeInicio++;
  pintarPalabra();
  pintarEstado();
  guardarPosicion();
  programar();
}

function iniciar() {
  if (!estado.fichas.length) return;
  if (estado.i >= estado.fichas.length - 1) estado.i = 0; // al terminar, «iniciar» vuelve a empezar
  estado.reproduciendo = true;
  estado.desdeInicio = 0;
  pintar();
  programar();
}

function pausar() {
  estado.reproduciendo = false;
  clearTimeout(estado.temporizador);
  guardarPosicion();
  pintar();
}

const alternar = () => (estado.reproduciendo ? pausar() : iniciar());

function irA(i) {
  estado.i = Math.min(Math.max(0, i), estado.fichas.length - 1);
  estado.desdeInicio = 0;
  pintar();
  guardarPosicion();
  programar();
}

function cambiarPpm(nuevo) {
  estado.ppm = Math.min(PPM_MAX, Math.max(PPM_MIN, Math.round(nuevo / PASO_PPM) * PASO_PPM));
  localStorage.setItem(CLAVE_PPM, estado.ppm);
  pintarEstado();
}

const acciones = {
  alternar,
  atras: () => irA(estado.i - 1),
  adelante: () => irA(estado.i + 1),
  'oracion-atras': () => {
    const ini = inicioOracion(estado.fichas, estado.i);
    // Si ya está al inicio de la oración, salta al inicio de la anterior.
    irA(estado.i > ini ? ini : inicioOracion(estado.fichas, Math.max(0, ini - 1)));
  },
  'oracion-adelante': () => irA(siguienteOracion(estado.fichas, estado.i)),
  lento: () => cambiarPpm(estado.ppm - PASO_PPM),
  rapido: () => cambiarPpm(estado.ppm + PASO_PPM),
};

// ---------- Vistas y memoria ----------

function guardarPosicion() {
  try {
    localStorage.setItem(CLAVE_ULTIMO, JSON.stringify({ texto: ui.entrada.value, i: estado.i }));
  } catch { /* texto demasiado grande para localStorage: se sigue sin recordar posición */ }
}

function abrirLector(posicion = 0) {
  estado.fichas = tokenizar(ui.entrada.value);
  if (!estado.fichas.length) {
    ui.entrada.focus();
    return;
  }
  estado.i = Math.min(posicion, estado.fichas.length - 1);
  estado.reproduciendo = false;
  ui.editor.hidden = true;
  ui.lector.hidden = false;
  ui.btnTexto.hidden = false;
  pintar();
  guardarPosicion();
  ui.btnPlay.focus();
}

function abrirEditor() {
  pausar();
  ui.lector.hidden = true;
  ui.btnTexto.hidden = true;
  ui.editor.hidden = false;
  ui.entrada.focus();
}

function actualizarConteo() {
  const n = ui.entrada.value.split(/\s+/).filter(Boolean).length;
  ui.conteo.textContent = n ? `${n.toLocaleString('es')} palabras` : '';
}

// ---------- Eventos ----------

ui.btnLeer.addEventListener('click', () => abrirLector(0));
ui.btnTexto.addEventListener('click', abrirEditor);
ui.entrada.addEventListener('input', actualizarConteo);
ui.entrada.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) abrirLector(0);
});
ui.visor.addEventListener('click', alternar);
ui.progreso.addEventListener('input', () => irA(Number(ui.progreso.value)));
ui.ppm.addEventListener('input', () => cambiarPpm(Number(ui.ppm.value)));
document.querySelectorAll('[data-accion]').forEach(b =>
  b.addEventListener('click', () => acciones[b.dataset.accion]()));

document.addEventListener('keydown', e => {
  if (ui.lector.hidden || e.target === ui.entrada) return;
  const teclas = {
    ' ': 'alternar',
    ArrowLeft: e.shiftKey ? 'oracion-atras' : 'atras',
    ArrowRight: e.shiftKey ? 'oracion-adelante' : 'adelante',
    ArrowUp: 'rapido',
    ArrowDown: 'lento',
  };
  if (e.key === 'Escape') { abrirEditor(); return; }
  const accion = teclas[e.key];
  if (!accion) return;
  e.preventDefault();
  // Si un botón tiene el foco, la barra espaciadora también lo «pulsaría»: se quita el foco para no duplicar.
  if (document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
  acciones[accion]();
});

// Al salir de la pestaña se pausa, para no perder el hilo.
document.addEventListener('visibilitychange', () => { if (document.hidden && estado.reproduciendo) pausar(); });

// ---------- Inicio ----------

(function arrancar() {
  let ultimo = null;
  try { ultimo = JSON.parse(localStorage.getItem(CLAVE_ULTIMO)); } catch { /* sin datos previos */ }
  ui.entrada.value = ultimo?.texto?.trim() ? ultimo.texto : TEXTO_EJEMPLO;
  actualizarConteo();
  abrirLector(ultimo?.i ?? 0);
})();
