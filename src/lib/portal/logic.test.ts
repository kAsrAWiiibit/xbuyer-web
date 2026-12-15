import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { birthOutsideCategory, csvLine, duplicateNumbers, friendly, reviewTeam, shortName, validDoc, validHex, type Category, type PlayerDraft } from './logic.ts';

const inf: Category = { id: 'inf', name: 'Infantil', birthYears: [2012, 2013], min: 2, max: 4 };
const player = (o: Partial<PlayerDraft> = {}): PlayerDraft => ({ first_name: 'Ana', last_name: 'Gómez', number: 1, goalkeeper: false, birth_date: '2012-05-01', doc_type: 'none', doc_number: '', ...o });

describe('documentos', () => {
  it('DNI y NIE con su letra', () => {
    assert.ok(validDoc('dni', '12345678-z'));
    assert.ok(!validDoc('dni', '12345678A'));
    assert.ok(validDoc('nie', 'X1234567L'));
    assert.ok(!validDoc('nie', 'X1234567A'));
    assert.ok(validDoc('passport', 'ab 123456'));
    assert.ok(!validDoc('passport', '12'));
    assert.ok(validDoc('none', ''));
    assert.ok(!validDoc('none', '1'));
    assert.ok(!validDoc('dni', ''));
  });
});

describe('categorías y nombres', () => {
  it('fecha fuera de categoría: aviso', () => {
    assert.equal(birthOutsideCategory('2012-01-01', inf), false);
    assert.equal(birthOutsideCategory('2015-01-01', inf), true);
    assert.equal(birthOutsideCategory('', inf), false);
  });
  it('nombre abreviado', () => {
    assert.equal(shortName('Julián', 'García Pérez'), 'Julián G.');
    assert.equal(shortName('José Luis', 'de la Fuente'), 'José Luis F.');
    assert.equal(shortName('Leo', ''), 'Leo');
  });
  it('dorsales repetidos', () => assert.deepEqual([...duplicateNumbers([{ number: 1 }, { number: 1 }, { number: null }, { number: 2 }])], [1]));
});

describe('revisión antes de enviar', () => {
  it('errores y avisos', () => {
    const ok = reviewTeam({ name: 'X', category_id: 'inf', staff: [{}], gk_colors: { primary: '#00A651', secondary: '#FFFFFF' }, players: [player(), player({ number: 2, goalkeeper: true })] }, inf, true);
    assert.deepEqual(ok.errors, []);
    assert.deepEqual(ok.warnings, []);
    const bad = reviewTeam({ name: 'X', category_id: 'inf', staff: [], players: [player({ number: 1 }), player({ number: 1, birth_date: '2016-01-01', doc_type: 'dni', doc_number: '1' })] }, inf, true);
    assert.match(bad.errors.join(' '), /repetidos/);
    assert.match(bad.errors.join(' '), /documentos/);
    assert.deepEqual(bad.warnings.map((w) => w.code).sort(), ['birth_outside_category', 'no_goalkeeper', 'no_staff']);
    assert.ok(reviewTeam({ name: 'X', category_id: '', staff: [], players: [] }, undefined, true).errors.length >= 2);
  });
  it('con un portero marcado, la equipación del portero es obligatoria', () => {
    const team = { name: 'X', category_id: 'inf', staff: [{}], players: [player(), player({ number: 2, goalkeeper: true })] };
    assert.match(reviewTeam(team, inf, true).errors.join(' '), /equipación del portero/);
    assert.match(reviewTeam({ ...team, gk_colors: { primary: 'verde', secondary: '#FFFFFF' } }, inf, true).errors.join(' '), /equipación del portero/);
    assert.deepEqual(reviewTeam({ ...team, gk_colors: { primary: '#00A651', secondary: '#FFFFFF' } }, inf, true).errors, []);
    assert.deepEqual(reviewTeam({ ...team, players: [player()] }, inf, true).errors, []);
  });
  it('sin apellidos (interruptor): no se exigen', () => assert.deepEqual(reviewTeam({ name: 'X', category_id: 'inf', staff: [], players: [player({ last_name: '' }), player({ number: 2, last_name: '' })] }, inf, false).errors, []));
});

describe('varios', () => {
  it('colores, mensajes y CSV', () => {
    assert.ok(validHex('#1863B8') && !validHex('rojo'));
    assert.match(friendly('VERSION: x'), /Recarga/);
    assert.match(friendly('Invalid login credentials'), /incorrectos/);
    assert.equal(csvLine(['a"b', '=1+1', null, 3]), '"a""b","\'=1+1","","3"');
  });
});
