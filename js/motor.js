// Motor del lector RSVP: funciones puras, sin acceso a la página.
// Se prueban con `node --test tests/` y las usa js/app.js en el navegador.

const ES_LETRA = /[\p{L}\p{N}]/u;
const CIERRES = /[»"”'’)\]}]+$/u;
const LARGO_MAXIMO = 13;

/** Posición de la primera y la última letra o número de la palabra (sin puntuación). */
function nucleo(palabra) {
  const letras = [...palabra];
  let ini = letras.findIndex(c => ES_LETRA.test(c));
  if (ini === -1) return { ini: 0, largo: 0 };
  let fin = letras.length - 1;
  while (!ES_LETRA.test(letras[fin])) fin--;
  return { ini, largo: fin - ini + 1 };
}

/**
 * Índice (en caracteres) de la letra de reconocimiento óptimo.
 * Tabla según la longitud del núcleo: 1 → 1.ª, 2–5 → 2.ª, 6–9 → 3.ª, 10–13 → 4.ª, 14+ → 5.ª.
 */
export function indiceOrp(palabra) {
  const { ini, largo } = nucleo(palabra);
  if (largo === 0) return 0;
  let pos;
  if (largo <= 1) pos = 0;
  else if (largo <= 5) pos = 1;
  else if (largo <= 9) pos = 2;
  else if (largo <= 13) pos = 3;
  else pos = 4;
  return ini + pos;
}

/** Tipo de pausa que pide la puntuación final de una palabra. */
function pausaDe(palabra) {
  const sinCierres = palabra.replace(CIERRES, '');
  const ultimo = sinCierres.at(-1);
  if (ultimo && '.?!…'.includes(ultimo)) return 'oracion';
  if (ultimo && ',;:'.includes(ultimo)) return 'coma';
  return null;
}

/** Parte palabras de más de 13 caracteres en trozos parejos; todos menos el último llevan guion. */
export function partirPalabra(palabra) {
  const letras = [...palabra];
  if (letras.length <= LARGO_MAXIMO) return [palabra];
  const partes = Math.ceil(letras.length / (LARGO_MAXIMO - 1));
  const tam = Math.ceil(letras.length / partes);
  const trozos = [];
  for (let i = 0; i < letras.length; i += tam) trozos.push(letras.slice(i, i + tam).join(''));
  return trozos.map((t, i) => (i < trozos.length - 1 ? t + '-' : t));
}

/**
 * Convierte un texto en fichas { texto, pausa }.
 * pausa: null | 'coma' | 'oracion' | 'parrafo'. Un salto de línea doble cierra párrafo
 * y la última palabra del texto siempre cierra oración.
 */
export function tokenizar(texto) {
  const fichas = [];
  const parrafos = texto.replace(/\r\n?/g, '\n').split(/\n\s*\n/);
  for (const parrafo of parrafos) {
    const palabras = parrafo.split(/\s+/).filter(Boolean);
    if (palabras.length === 0) continue;
    for (const palabra of palabras) {
      const pausa = pausaDe(palabra);
      const trozos = partirPalabra(palabra);
      trozos.forEach((t, i) => fichas.push({ texto: t, pausa: i === trozos.length - 1 ? pausa : null }));
    }
    fichas.at(-1).pausa = 'parrafo';
  }
  if (fichas.length) {
    const ultima = fichas.at(-1);
    // El último párrafo no abre otro: su cierre es un fin de oración, salvo que ya tenga coma.
    ultima.pausa = pausaDe(ultima.texto) ?? 'oracion';
  }
  return fichas;
}

const EXTRA_PAUSA = { coma: 0.5, oracion: 1, parrafo: 1.5 };

/** Milisegundos que se muestra una ficha a una velocidad dada (palabras por minuto). */
export function duracion(ficha, ppm) {
  const base = 60000 / ppm;
  const { largo } = nucleo(ficha.texto.replace(/-$/, ''));
  let factor = largo >= 10 ? 1.5 : largo >= 7 ? 1.25 : 1;
  factor += EXTRA_PAUSA[ficha.pausa] ?? 0;
  return base * factor;
}

const PALABRAS_ARRANQUE = 10;

/** Multiplicador de tiempo para la n-ésima palabra tras pulsar «iniciar»: arranca lento y acelera. */
export function factorArranque(n) {
  if (n >= PALABRAS_ARRANQUE) return 1;
  return 1 + ((PALABRAS_ARRANQUE - n) / PALABRAS_ARRANQUE) * 0.8;
}

const CIERRA_ORACION = p => p === 'oracion' || p === 'parrafo';

/** Índice de la primera ficha de la oración que contiene la ficha i. */
export function inicioOracion(fichas, i) {
  let j = i - 1;
  while (j >= 0 && !CIERRA_ORACION(fichas[j].pausa)) j--;
  return j + 1;
}

/** Índice de la primera ficha de la oración siguiente (o el inicio de la última si no hay más). */
export function siguienteOracion(fichas, i) {
  let k = i;
  while (k < fichas.length && !CIERRA_ORACION(fichas[k].pausa)) k++;
  if (k + 1 >= fichas.length) return inicioOracion(fichas, fichas.length - 1);
  return k + 1;
}

/** Milisegundos que faltan para terminar desde la ficha i. */
export function tiempoRestante(fichas, i, ppm) {
  let total = 0;
  for (let k = i; k < fichas.length; k++) total += duracion(fichas[k], ppm);
  return total;
}
