import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMatches, matchLevel, normalizeName } from '../src/services/customerMatch.js';

test('normaliza tildes, mayúsculas y espacios', () => {
  assert.equal(normalizeName('  José   PÉREZ '), 'jose perez');
});

test('mismo nombre escrito distinto o mismo teléfono: es el mismo', () => {
  assert.equal(matchLevel({ name: 'Luciano ferreyra' }, { name: 'Luciano Ferreyra' }), 'same');
  assert.equal(matchLevel({ name: 'Juan Pérez' }, { name: 'juan perez' }), 'same');
  assert.equal(matchLevel({ name: 'Juancito', phone: '341 15 555-1234' }, { name: 'Juan Pérez', phone: '+54 9 341 5551234' }), 'same');
});

test('nombres parecidos: pregunta', () => {
  assert.equal(matchLevel({ name: 'Juan' }, { name: 'Juan Pérez' }), 'similar');
  assert.equal(matchLevel({ name: 'Lucho Ferreyra' }, { name: 'Luciano Ferreyra' }), 'similar');
  assert.equal(matchLevel({ name: 'Martin Gonzales' }, { name: 'Martín González' }), 'similar');
  assert.equal(matchLevel({ name: 'Bruno Castelani' }, { name: 'Bruno Castellani' }), 'similar');
});

test('distintos: no molesta', () => {
  assert.equal(matchLevel({ name: 'Juan Gómez' }, { name: 'Juan Pérez' }), null);
  assert.equal(matchLevel({ name: 'Ana' }, { name: 'Valentina' }), null);
  assert.equal(matchLevel({ name: 'Pedro Ruiz', phone: '123' }, { name: 'Pablo Díaz', phone: '123' }), null); // teléfono muy corto, no cuenta
});

test('ordena: primero los iguales', () => {
  const people = [{ id: 1, name: 'Juan Pérez Gómez' }, { id: 2, name: 'Juan Pérez' }, { id: 3, name: 'Ana' }];
  assert.deepEqual(findMatches({ name: 'juan perez' }, people).map((p) => [p.id, p.match]), [[2, 'same'], [1, 'similar']]);
});
