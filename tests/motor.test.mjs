import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  tokenizar, indiceOrp, duracion, factorArranque,
  inicioOracion, siguienteOracion, tiempoRestante, partirPalabra,
} from '../js/motor.js';

test('indiceOrp sigue la tabla por longitud', () => {
  assert.equal(indiceOrp('a'), 0);
  assert.equal(indiceOrp('de'), 1);
  assert.equal(indiceOrp('casa'), 1);
  assert.equal(indiceOrp('lectura'), 2);       // 7 letras → 3.ª
  assert.equal(indiceOrp('velocidad'), 2);     // 9 letras → 3.ª
  assert.equal(indiceOrp('comprensión'), 3);   // 11 letras → 4.ª
  assert.equal(indiceOrp('reconocimientos'), 4); // 15 letras → 5.ª
});

test('indiceOrp ignora la puntuación al medir y al ubicar', () => {
  // «¿Casa?» → núcleo «Casa» (4 letras → 2.ª letra), desplazado por «¿»
  assert.equal(indiceOrp('¿Casa?'), 2);
  assert.equal(indiceOrp('(lectura),'), 3);
  assert.equal(indiceOrp('—'), 0);
  assert.equal(indiceOrp(''), 0);
});

test('tokenizar separa palabras y marca pausas', () => {
  const f = tokenizar('Hola, mundo. Otra frase\n\nNuevo párrafo');
  assert.deepEqual(f.map(x => x.texto), ['Hola,', 'mundo.', 'Otra', 'frase', 'Nuevo', 'párrafo']);
  assert.deepEqual(f.map(x => x.pausa), ['coma', 'oracion', null, 'parrafo', null, 'oracion']);
});

test('tokenizar reconoce fin de oración con comillas, ¿? y ¡!', () => {
  const f = tokenizar('Dijo «basta.» ¿Seguro? ¡Sí! Fin;');
  assert.deepEqual(f.map(x => x.pausa), [null, 'oracion', 'oracion', 'oracion', 'coma']);
});

test('tokenizar de texto vacío devuelve lista vacía', () => {
  assert.deepEqual(tokenizar('   \n  '), []);
});

test('partirPalabra corta las palabras de más de 13 letras', () => {
  assert.deepEqual(partirPalabra('casa'), ['casa']);
  const trozos = partirPalabra('electroencefalografista');
  assert.ok(trozos.length >= 2);
  assert.ok(trozos.every(t => t.replace(/-$/, '').length <= 13));
  assert.equal(trozos.map(t => t.replace(/-$/, '')).join(''), 'electroencefalografista');
  assert.ok(trozos.slice(0, -1).every(t => t.endsWith('-')));
});

test('tokenizar aplica la partición y la pausa queda en el último trozo', () => {
  const f = tokenizar('electroencefalografista.');
  assert.ok(f.length >= 2);
  assert.equal(f.at(-1).pausa, 'oracion');
  assert.ok(f.slice(0, -1).every(x => x.pausa === null));
});

test('duracion: base, palabras largas y pausas', () => {
  const base = 60000 / 300; // 200 ms
  assert.equal(duracion({ texto: 'casa', pausa: null }, 300), base);
  assert.equal(duracion({ texto: 'lectura', pausa: null }, 300), base * 1.25);
  assert.equal(duracion({ texto: 'comprensión', pausa: null }, 300), base * 1.5);
  assert.equal(duracion({ texto: 'casa,', pausa: 'coma' }, 300), base * 1.5);
  assert.equal(duracion({ texto: 'casa.', pausa: 'oracion' }, 300), base * 2);
  assert.equal(duracion({ texto: 'casa', pausa: 'parrafo' }, 300), base * 2.5);
});

test('factorArranque desacelera al inicio y luego vale 1', () => {
  assert.ok(factorArranque(0) > factorArranque(3));
  assert.ok(factorArranque(0) <= 2);
  assert.equal(factorArranque(10), 1);
  assert.equal(factorArranque(100), 1);
});

test('inicioOracion y siguienteOracion', () => {
  const f = tokenizar('Uno dos. Tres cuatro cinco. Seis.');
  // índices: 0 Uno, 1 dos., 2 Tres, 3 cuatro, 4 cinco., 5 Seis.
  assert.equal(inicioOracion(f, 0), 0);
  assert.equal(inicioOracion(f, 1), 0);
  assert.equal(inicioOracion(f, 3), 2);
  assert.equal(inicioOracion(f, 5), 5);
  assert.equal(siguienteOracion(f, 0), 2);
  assert.equal(siguienteOracion(f, 3), 5);
  assert.equal(siguienteOracion(f, 5), 5); // ya en la última
});

test('tiempoRestante suma desde la posición actual', () => {
  const f = tokenizar('casa casa casa');
  // la última «casa» cierra el texto como fin de oración: 200 + 200 + 400
  assert.equal(tiempoRestante(f, 0, 300), 800);
  assert.equal(tiempoRestante(f, 2, 300), 400);
  assert.equal(tiempoRestante(f, 3, 300), 0);
});
