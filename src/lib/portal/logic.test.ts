import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { entryStep, passwordLead, accessMail, birthOutsideCategory, csvLine, mailtoLink, passwordIssue, validEmail, duplicateNumbers, friendly, reviewTeam, shortName, validDoc, validHex, type Category, type PlayerDraft } from './logic.ts';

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

describe('acceso por correo', () => {
  const input = { name: 'Marta Ficticia', email: 'marta@club.test', password: 'abcd-efgh-jkmn-pqrs', url: 'https://web.test/myteaminfo/', expiresAt: '2027-01-02T10:00:00Z' };
  it('el correo lleva enlace, usuario, contraseña temporal e instrucciones', () => {
    const m = accessMail(input);
    assert.equal(m.to, 'marta@club.test');
    for (const t of ['https://web.test/myteaminfo/', 'Usuario: marta@club.test', 'Contraseña temporal: abcd-efgh-jkmn-pqrs', 'contraseña nueva', 'caduca el', 'Tu plantilla ya está cargada']) assert.ok(m.body.includes(t), t);
  });
  it('el de Barcelona nombra su torneo y no habla de plantillas ya cargadas', () => {
    const m = accessMail({ ...input, city: 'Barcelona' });
    assert.ok(m.subject.endsWith('Xbuyer Cup Barcelona'));
    assert.ok(m.body.includes('Xbuyer Cup Barcelona') && !m.body.includes('Madrid') && !m.body.includes('ya está cargada'));
  });
  it('el enlace mailto codifica asunto y texto', () => {
    const link = mailtoLink(accessMail(input));
    assert.ok(link?.startsWith('mailto:marta@club.test?subject='));
    assert.ok(!/\s/.test(link ?? ''));
    assert.ok(link?.includes(encodeURIComponent('abcd-efgh-jkmn-pqrs')));
  });
  it('un correo raro no genera enlace (nada de ?bcc= ni varios destinatarios)', () => {
    assert.equal(mailtoLink({ to: 'a@b.test?bcc=x@y.test', subject: 's', body: 'b' }), null);
    assert.equal(mailtoLink({ to: 'a@b.test,c@d.test', subject: 's', body: 'b' }), null);
    assert.ok(!validEmail('sin-arroba'));
    assert.ok(validEmail("o'brien+x@club.es"));
  });
  it('la contraseña nueva pide 10 caracteres con letras y números', () => {
    assert.ok(passwordIssue('corta1'));
    assert.ok(passwordIssue('solo-letras-largas'));
    assert.ok(passwordIssue('1234567890123'));
    assert.equal(passwordIssue('Nueva-clave-2027'), null);
  });
});

describe('primer acceso del administrador de la organización', () => {
  it('con la temporal por cambiar, el formulario «Elige tu contraseña»', () => {
    assert.equal(entryStep({ manager: false, org_admin: true, must_change: true, expired: false }), 'password');
    assert.equal(entryStep({ manager: true, org_admin: false, must_change: true, expired: false }), 'password');
  });
  it('temporal caducada: se sale, no hay formulario', () => {
    assert.equal(entryStep({ manager: false, org_admin: true, must_change: true, expired: true }), 'expired');
  });
  it('contraseña ya elegida: sigue al portal', () => {
    assert.equal(entryStep({ manager: false, org_admin: true, must_change: false, expired: false }), 'continue');
    assert.equal(entryStep({ manager: false, must_change: false, expired: false }), 'continue');
  });
  it('un servidor sin `org_admin` (anterior a la migración) no rompe nada', () => {
    assert.equal(entryStep({ manager: true, must_change: true, expired: false }), 'password');
  });
  it('el texto del primer acceso distingue a la organización y el cambio voluntario no', () => {
    assert.match(passwordLead(true, true), /administración del portal/);
    assert.doesNotMatch(passwordLead(true, false), /administración/);
    assert.equal(passwordLead(false, true), 'Elige una contraseña nueva.');
  });
});
