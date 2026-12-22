/**
 * MyTeamInfo: pantallas del portal (DOM a mano, sin librerías). Todo texto de usuario entra con textContent: nunca innerHTML con datos.
 * Responsable: sus equipos (formulario guiado con borrador). Organización: lista por estado, ficha, hoja de verificación, ajustes.
 */
import { createApi, PortalError, type Api, type Config } from './api.ts';
import { accessMail, birthOutsideCategory, csvLine, duplicateNumbers, entryStep, mailtoLink, passwordIssue, passwordLead, reviewTeam, shortName, validDoc, validEmail, validHex, type AccountStatus, type Category, type DocType, type PlayerDraft } from './logic.ts';

type Child = Node | string | null | false | undefined;
type Attrs = Record<string, string | number | boolean | ((e: Event) => void) | undefined>;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k.replace(/^on/, ''), v);
    else if (k === 'class') el.className = String(v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

interface Settings {
  closesAt?: string | null;
  closed: boolean;
  surnames: boolean;
  categories: Category[];
}
interface TeamSummary {
  id: string;
  name: string;
  club: string;
  category_id: string;
  status: 'draft' | 'sent' | 'published';
  logo_status: 'none' | 'pending' | 'approved';
  players: number;
  sent_version?: number | null;
  data_version: number;
}
interface StaffMember {
  name: string;
  role: 'mister' | 'assistant' | 'delegate';
}
interface Team {
  id: string;
  name: string;
  club: string;
  category_id: string;
  colors: { primary: string; secondary: string };
  /** Equipación del portero (null hasta que se elige) */
  gk_colors: { primary: string; secondary: string } | null;
  staff: StaffMember[];
  logo_path: string | null;
  logo_status: 'none' | 'pending' | 'approved';
  status: 'draft' | 'sent' | 'published';
  data_version: number;
  sent_version: number | null;
  players: PlayerDraft[];
  manager?: { name: string; email: string; phone: string | null };
}

const STATUS_TEXT: Record<string, string> = { empty: 'Sin empezar', draft: 'Borrador', sent: 'Enviado', published: 'Publicado' };
const ROLE_TEXT: Record<string, string> = { mister: 'Mister', assistant: 'Ayudante', delegate: 'Delegado' };
const DOC_TEXT: Record<DocType, string> = { none: 'Sin documento', dni: 'DNI', nie: 'NIE', passport: 'Pasaporte' };

export function start(root: HTMLElement) {
  const cfg: Config = { url: root.dataset.url ?? '', key: root.dataset.key ?? '', domain: root.dataset.domain ?? '', torneo: root.dataset.torneo ?? '', ciudad: root.dataset.ciudad === 'Barcelona' ? 'Barcelona' : 'Madrid' };
  if (!cfg.url || !cfg.key) {
    root.replaceChildren(h('p', { class: 'mti-aviso' }, 'El portal todavía no está configurado.'));
    return;
  }
  const api = createApi(cfg);
  let settings: Settings = { closed: false, surnames: true, categories: [] };
  let role: 'manager' | 'admin' | null = null;
  /** Administrador de la organización solo del portal (puede cambiar su contraseña desde la cabecera; los administradores con perfil de Gestión, no) */
  let orgAdmin = false;
  let me: { name: string; email: string; phone: string | null } | null = null;

  const show = (...nodes: Child[]) => {
    root.replaceChildren(...(nodes.filter(Boolean) as Node[]));
    window.scrollTo({ top: 0 });
  };
  const banner = (text: string, kind: 'error' | 'ok' = 'error') => h('p', { class: `mti-aviso mti-aviso--${kind}`, role: kind === 'error' ? 'alert' : 'status' }, text);

  /** Mensaje en pantalla (diálogos del navegador solo para confirmar) */
  let flash: HTMLElement | null = null;
  const notify = (text: string, kind: 'error' | 'ok' = 'error') => {
    flash?.remove();
    flash = banner(text, kind);
    root.prepend(flash);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const guard = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      if (!api.signedIn) return void loginView(e instanceof Error ? e.message : undefined);
      notify(e instanceof Error ? e.message : String(e));
    }
  };

  const field = (label: string, input: HTMLElement, hint?: string | HTMLElement) => h('label', { class: 'mti-campo' }, h('span', { class: 'mti-etiqueta' }, label), input, typeof hint === 'string' ? h('span', { class: 'mti-pista' }, hint) : hint);
  const text = (value: string, on: (v: string) => void, o: Attrs = {}) => {
    const i = h('input', { type: 'text', autocomplete: 'off', ...o });
    i.value = value;
    i.addEventListener('input', () => on(i.value));
    return i;
  };
  const categoryName = (id: string) => settings.categories.find((c) => c.id === id)?.name ?? '—';
  const categoryOf = (id: string) => settings.categories.find((c) => c.id === id);
  const dateText = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' }) : '');

  /* ───────── Acceso ───────── */
  function loginView(error?: string) {
    const user = h('input', { type: 'text', autocomplete: 'username', autocapitalize: 'none', required: true });
    const pass = h('input', { type: 'password', autocomplete: 'current-password', required: true });
    const btn = h('button', { type: 'submit', class: 'mti-boton' }, 'Entrar');
    show(
      h('h1', {}, 'MyTeamInfo'),
      h('p', { class: 'mti-lead' }, `Da de alta tu equipo en la Xbuyer Cup ${cfg.ciudad}. Entra con el usuario y la contraseña que te ha enviado la organización.`),
      error ? banner(error) : null,
      h(
        'form',
        {
          class: 'mti-form',
          onsubmit: async (e: Event) => {
            e.preventDefault();
            btn.disabled = true;
            try {
              await api.signIn(user.value, pass.value);
              await enter();
            } catch (err) {
              loginView(err instanceof Error ? err.message : String(err));
            }
          },
        },
        field('Usuario', user),
        field('Contraseña', pass),
        btn,
      ),
      h('p', { class: 'mti-pista' }, '¿Has perdido la contraseña? Escribe a la organización y te enviaremos otra. Los datos que facilites son privados: solo los ven tu equipo y la organización.'),
      h('h2', {}, '¿Aún no tienes acceso?'),
      h('p', {}, 'Solicítalo con el código que te ha dado la organización. Te enviaremos tu acceso por correo.'),
      h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => requestView() }, 'Solicitar acceso'),
    );
  }

  /* ───────── Solicitud de acceso (pública) ───────── */
  function requestView(error?: string, previous?: { email: string; name: string; club: string }) {
    const email = h('input', { type: 'text', inputmode: 'email', autocomplete: 'email', autocapitalize: 'none', maxlength: 120, required: true });
    const name = text(previous?.name ?? '', () => undefined, { maxlength: 80, autocomplete: 'name', required: true });
    const club = text(previous?.club ?? '', () => undefined, { maxlength: 80, required: true });
    const code = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', maxlength: 40, required: true });
    email.value = previous?.email ?? '';
    const btn = h('button', { type: 'submit', class: 'mti-boton' }, 'Enviar solicitud');
    show(
      h('div', { class: 'mti-cabecera' }, h('button', { type: 'button', class: 'mti-enlace', onclick: () => loginView() }, '← Volver'), h('h1', {}, 'Solicitar acceso')),
      h('p', { class: 'mti-lead' }, 'Rellena tus datos y el código del torneo que te ha dado la organización. Recibirás tu acceso por correo.'),
      error ? banner(error) : null,
      h(
        'form',
        {
          class: 'mti-form',
          onsubmit: async (e: Event) => {
            e.preventDefault();
            const values = { email: email.value.trim(), name: name.value.trim(), club: club.value.trim() };
            if (!validEmail(values.email)) return requestView('Escribe un correo válido (sin espacios).', values);
            btn.disabled = true;
            try {
              const r = await api.rpc<{ ok: boolean; reason?: string }>('portal_request_access', { p_tournament: cfg.torneo, p_code: code.value, p_email: values.email, p_name: values.name, p_club: values.club });
              if (r.ok) return requestDoneView();
              return requestView(r.reason === 'closed' ? 'Las solicitudes no están abiertas ahora mismo. Escribe a la organización.' : 'El código no es correcto. Revísalo con el que te envió la organización.', values);
            } catch (err) {
              requestView(err instanceof Error ? err.message : String(err), values);
            }
          },
        },
        field('Correo electrónico', email, 'Será tu usuario y donde recibirás el acceso.'),
        field('Tu nombre', name),
        field('Club', club),
        field('Código del torneo', code),
        btn,
      ),
      h('p', { class: 'mti-pista' }, 'Solo guardamos estos datos para darte el acceso. No se publican.'),
    );
  }

  function requestDoneView() {
    show(
      h('h1', {}, 'Solicitud recibida'),
      h('p', { class: 'mti-aviso mti-aviso--ok', role: 'status' }, 'Solicitud recibida; la organización te enviará tu acceso por correo.'),
      h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => loginView() }, 'Ir a la entrada'),
    );
  }

  /* ───────── Primer acceso: contraseña temporal por cambiar ───────── */
  function passwordView(forced: boolean, error?: string) {
    const a = h('input', { type: 'password', autocomplete: 'new-password', required: true, maxlength: 72 });
    const b = h('input', { type: 'password', autocomplete: 'new-password', required: true, maxlength: 72 });
    const btn = h('button', { type: 'submit', class: 'mti-boton' }, 'Guardar contraseña');
    show(
      h('h1', {}, forced ? 'Elige tu contraseña' : 'Cambiar contraseña'),
      h('p', { class: 'mti-lead' }, passwordLead(forced, orgAdmin)),
      error ? banner(error) : null,
      h(
        'form',
        {
          class: 'mti-form',
          onsubmit: async (e: Event) => {
            e.preventDefault();
            const issue = passwordIssue(a.value) ?? (a.value !== b.value ? 'Las dos contraseñas no coinciden.' : null);
            if (issue) return passwordView(forced, issue);
            btn.disabled = true;
            try {
              await api.rpc('portal_change_password', { p_tournament: cfg.torneo, p_password: a.value });
              a.value = b.value = '';
              await enter();
              notify('Contraseña guardada.', 'ok');
            } catch (err) {
              passwordView(forced, err instanceof Error ? err.message : String(err));
            }
          },
        },
        field('Contraseña nueva', a, 'Mínimo 10 caracteres, con letras y números.'),
        field('Repite la contraseña', b),
        btn,
      ),
      forced ? h('button', { type: 'button', class: 'mti-enlace', onclick: async () => { await api.signOut(); loginView(); } }, 'Salir') : null,
    );
  }

  async function enter() {
    role = null;
    const status = await api.rpc<AccountStatus>('portal_account_status', { p_tournament: cfg.torneo });
    orgAdmin = status.org_admin === true;
    const step = entryStep(status);
    if (step === 'expired') {
      await api.signOut();
      throw new PortalError('Tu contraseña temporal ha caducado. Pide otra a la organización.');
    }
    if (step === 'password') return passwordView(true);
    try {
      const s = await api.rpc<{ manager: typeof me; settings: Settings; teams: TeamSummary[] }>('portal_my_state', { p_tournament: cfg.torneo });
      role = 'manager';
      me = s.manager;
      settings = s.settings;
      return homeView(s.teams);
    } catch (e) {
      if (!(e instanceof PortalError) || !/no es de un responsable/.test(e.message)) throw e;
    }
    try {
      const o = await api.rpc<{ settings: Record<string, unknown> }>('portal_admin_overview', { p_tournament: cfg.torneo });
      role = 'admin';
      settings = { closed: false, surnames: o.settings.surnames !== false, categories: (o.settings.categories as Category[]) ?? [], closesAt: o.settings.closesAt as string | undefined };
      return adminView();
    } catch {
      await api.signOut();
      throw new PortalError('Esta cuenta no tiene acceso al portal de equipos.');
    }
  }

  const header = (title: string, back?: () => void) =>
    h(
      'div',
      { class: 'mti-cabecera' },
      back ? h('button', { type: 'button', class: 'mti-enlace', onclick: back }, '← Volver') : null,
      h('h1', {}, title),
      role === 'manager' || orgAdmin ? h('button', { type: 'button', class: 'mti-enlace', onclick: () => passwordView(false) }, 'Cambiar contraseña') : null,
      h('button', { type: 'button', class: 'mti-enlace', onclick: async () => { await api.signOut(); loginView(); } }, 'Salir'),
    );

  /* ───────── Responsable: mis equipos ───────── */
  async function reload() {
    await guard(async () => void (await enter()));
  }

  function homeView(teams: TeamSummary[]) {
    const closeText = settings.closesAt ? `Plazo hasta el ${dateText(settings.closesAt)}${settings.closed ? ' (cerrado: solo puedes consultar)' : ''}.` : '';
    const phone = text(me?.phone ?? '', () => undefined, { type: 'tel', inputmode: 'tel', maxlength: 20, autocomplete: 'tel' });
    const nName = text('', () => undefined, { maxlength: 60 });
    const nClub = text('', () => undefined, { maxlength: 60 });
    const nCat = h('select', {}, h('option', { value: '' }, 'Elige categoría'), ...settings.categories.map((c) => h('option', { value: c.id }, `${c.name} (nacidos ${Math.min(...c.birthYears)}-${Math.max(...c.birthYears)})`)));
    show(
      header(`Hola, ${me?.name ?? ''}`),
      closeText ? h('p', { class: 'mti-lead' }, closeText) : null,
      h('h2', {}, 'Tus equipos'),
      teams.length === 0 ? h('p', {}, 'Todavía no has dado de alta ningún equipo.') : null,
      ...teams.map((t) =>
        h(
          'button',
          { type: 'button', class: 'mti-tarjeta', onclick: () => guard(() => openTeam(t.id)) },
          h('strong', {}, t.name),
          h('span', {}, `${categoryName(t.category_id)} · ${t.players} jugadores`),
          h('span', { class: `mti-estado mti-estado--${t.status}${t.sent_version != null && t.data_version > t.sent_version ? ' mti-estado--editado' : ''}` }, STATUS_TEXT[t.status] + (t.sent_version != null && t.data_version > t.sent_version ? ' · con cambios sin enviar' : '')),
        ),
      ),
      settings.closed
        ? null
        : h(
            'form',
            {
              class: 'mti-form',
              onsubmit: (e: Event) => {
                e.preventDefault();
                void guard(async () => {
                  const t = await api.rpc<Team>('portal_create_team', { p_tournament: cfg.torneo, p_name: nName.value, p_club: nClub.value, p_category: nCat.value });
                  await openTeam(t.id);
                });
              },
            },
            h('h2', {}, 'Añadir equipo'),
            field('Nombre del equipo', nName),
            field('Club', nClub),
            field('Categoría', nCat),
            h('button', { type: 'submit', class: 'mti-boton' }, 'Crear equipo'),
          ),
      h('h2', {}, 'Tus datos de contacto'),
      h('p', { class: 'mti-pista' }, `${me?.email ?? ''}. El teléfono es solo para la organización: nunca sale en la app.`),
      field('Teléfono de contacto', phone),
      settings.closed
        ? null
        : h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => { await api.rpc('portal_update_me', { p_tournament: cfg.torneo, p_phone: phone.value }); notify('Teléfono guardado.', 'ok'); }) }, 'Guardar teléfono'),
    );
  }

  /* ───────── Formulario del equipo ───────── */
  /** El servidor devuelve null en lo vacío; el formulario trabaja con textos */
  const normalize = (t: Team): Team => ({
    ...t,
    gk_colors: t.gk_colors ?? null,
    staff: t.staff ?? [],
    players: (t.players ?? []).map((p) => ({ ...p, last_name: p.last_name ?? '', birth_date: p.birth_date ?? '', doc_number: p.doc_number ?? '' })),
  });

  async function openTeam(id: string) {
    const fn = role === 'admin' ? 'portal_admin_get_team' : 'portal_get_team';
    const team = await api.rpc<Team>(fn, { p_tournament: cfg.torneo, p_team: id });
    teamView(normalize(team), 0);
  }

  const STEPS = ['Equipo', 'Colores', 'Jugadores', 'Cuerpo técnico', 'Enviar'];

  function teamView(team: Team, step: number) {
    const readOnly = role === 'manager' && settings.closed;
    let draft: Team = JSON.parse(JSON.stringify(team));
    let consent = false;

    const back = () => (role === 'admin' ? void guard(async () => void (await enter())) : void reload());
    const payload = () => ({
      name: draft.name,
      club: draft.club,
      category_id: draft.category_id,
      colors: draft.colors,
      gk_colors: draft.gk_colors,
      staff: draft.staff.filter((s) => s.name.trim()),
      players: draft.players.map((p) => ({ ...(p.id ? { id: p.id } : {}), first_name: p.first_name, last_name: p.last_name, number: p.number, goalkeeper: p.goalkeeper, birth_date: p.birth_date || null, doc_type: p.doc_type, doc_number: p.doc_type === 'none' ? null : p.doc_number })),
    });
    const save = async (): Promise<Team> => {
      const fn = role === 'admin' ? 'portal_admin_save_team' : 'portal_save_team';
      const saved = await api.rpc<Team>(fn, { p_tournament: cfg.torneo, p_team: draft.id, p_version: draft.data_version, p_payload: payload() });
      draft = { ...normalize(saved), manager: draft.manager };
      return draft;
    };
    const go = (n: number) => void guard(async () => { if (!readOnly) await save(); teamView(draft, n); });

    const tabs = h('nav', { class: 'mti-pasos', 'aria-label': 'Pasos' }, ...STEPS.map((s, i) => h('button', { type: 'button', class: `mti-paso${i === step ? ' mti-paso--on' : ''}`, 'aria-current': i === step ? 'step' : undefined, onclick: () => go(i) }, `${i + 1}. ${s}`)));
    const nav = h(
      'div',
      { class: 'mti-acciones' },
      readOnly ? null : h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => { await save(); teamView(draft, step); notify('Borrador guardado.', 'ok'); }) }, 'Guardar borrador'),
      step < STEPS.length - 1 ? h('button', { type: 'button', class: 'mti-boton', onclick: () => go(step + 1) }, 'Siguiente') : null,
    );

    const lock = (el: HTMLElement) => {
      if (readOnly) el.setAttribute('disabled', '');
      return el;
    };

    let body: Node[] = [];
    if (step === 0) body = stepTeam();
    if (step === 1) body = stepColors();
    if (step === 2) body = stepPlayers();
    if (step === 3) body = stepStaff();
    if (step === 4) body = stepSend();

    show(
      header(draft.name || 'Equipo', back),
      readOnly ? banner('El plazo ha terminado: solo puedes consultar. Si necesitas cambiar algo, escribe a la organización.', 'ok') : null,
      draft.manager ? h('p', { class: 'mti-pista' }, `Responsable: ${draft.manager.name} · ${draft.manager.email}${draft.manager.phone ? ` · ${draft.manager.phone}` : ''}`) : null,
      tabs,
      ...body,
      nav,
    );

    function stepTeam(): Node[] {
      const cat = h('select', {}, h('option', { value: '' }, 'Elige categoría'), ...settings.categories.map((c) => h('option', { value: c.id, selected: c.id === draft.category_id }, `${c.name} (nacidos ${Math.min(...c.birthYears)}-${Math.max(...c.birthYears)})`)));
      cat.addEventListener('change', () => (draft.category_id = cat.value));
      const logoBox = h('div', { class: 'mti-logo' }, h('span', { class: 'mti-pista' }, draft.logo_status === 'none' ? 'Sin logo todavía.' : draft.logo_status === 'pending' ? 'Logo subido: lo revisará la organización antes de publicarlo.' : 'Logo aprobado.'));
      if (draft.logo_path) void api.logoUrl(draft.logo_path).then((u) => u && logoBox.prepend(h('img', { src: u, alt: 'Logo del equipo', width: 96, height: 96 })));
      const file = h('input', { type: 'file', accept: 'image/png,image/jpeg' });
      file.addEventListener('change', () => void guard(async () => {
        const f = file.files?.[0];
        if (!f) return;
        if (f.size > 5 * 1024 * 1024) throw new PortalError('El logo no puede pesar más de 5 MB.');
        const blob = await squarePng(f);
        const path = `${cfg.torneo}/${draft.id}/logo-${Date.now()}.png`;
        await api.uploadLogo(path, blob);
        await api.rpc('portal_set_logo', { p_tournament: cfg.torneo, p_team: draft.id, p_path: path });
        await openTeam(draft.id);
      }));
      return [
        field('Nombre del equipo', lock(text(draft.name, (v) => (draft.name = v), { maxlength: 60 }))),
        field('Club', lock(text(draft.club, (v) => (draft.club = v), { maxlength: 60 }))),
        field('Categoría', lock(cat)),
        h('h2', {}, 'Logo del club'),
        logoBox,
        readOnly ? null : field('Subir logo (PNG o JPG, hasta 5 MB)', file, 'Se recorta cuadrado y se reduce en tu navegador. Queda privado hasta que la organización lo apruebe.'),
      ];
    }

    function stepColors(): Node[] {
      const pickers = (key: 'colors' | 'gk_colors', defaults: { primary: string; secondary: string }, title: string, hint?: string): Node[] => {
        const shirt = h('div', { class: 'mti-camiseta' });
        const cur = () => draft[key] ?? defaults;
        const paint = () => shirt.replaceChildren(shirtSvg(cur().primary, cur().secondary));
        const pick = (label: string, k: 'primary' | 'secondary') => {
          const i = h('input', { type: 'color', value: cur()[k] });
          i.addEventListener('input', () => { draft[key] = { ...cur(), [k]: i.value }; paint(); });
          return field(label, lock(i));
        };
        paint();
        return [h('h2', {}, title), hint ? h('p', { class: 'mti-pista' }, hint) : null, pick('Color principal', 'primary'), pick('Color secundario', 'secondary'), shirt].filter((n): n is Node => n !== null);
      };
      const keepers = draft.players.some((p) => p.goalkeeper);
      // La equipación del portero parte de un color distinto al del equipo; si hay portero marcado, queda elegida (obligatoria)
      if (keepers && !draft.gk_colors && !readOnly) draft.gk_colors = { primary: '#FFEB3B', secondary: '#212121' };
      return [
        ...pickers('colors', draft.colors, 'Colores de la equipación'),
        ...pickers('gk_colors', { primary: '#FFEB3B', secondary: '#212121' }, 'Equipación del portero', keepers ? 'Obligatoria: has marcado algún portero. Se verá con una camiseta de estos colores y la etiqueta «POR».' : 'Se pide si marcas algún portero (paso Jugadores). Se verá con una camiseta de estos colores y la etiqueta «POR».'),
      ];
    }

    function stepPlayers(): Node[] {
      const cat = categoryOf(draft.category_id);
      const list = h('div', { class: 'mti-jugadores' });
      const title = h('h2', {}, '');
      // Cada tarjeta se construye una vez; al teclear solo se actualizan sus avisos (volver a pintar la lista quitaría el foco)
      let updaters: (() => void)[] = [];
      const refresh = () => {
        const d = duplicateNumbers(draft.players);
        title.textContent = `Jugadores (${draft.players.length})`;
        for (const u of updaters) u();
        void d;
      };
      const card = (p: PlayerDraft, idx: number) => {
        const hint = () => h('span', { class: 'mti-pista' });
        const hBirth = hint();
        const hNum = hint();
        const hDoc = hint();
        const name = h('strong', {}, '');
        const num = h('input', { type: 'number', min: 0, max: 99, inputmode: 'numeric', value: p.number ?? '' });
        num.addEventListener('input', () => { p.number = num.value === '' ? null : Number(num.value); refresh(); });
        const birth = h('input', { type: 'date', value: p.birth_date, min: '1990-01-01', max: new Date().toISOString().slice(0, 10) });
        birth.addEventListener('input', () => { p.birth_date = birth.value; refresh(); });
        const docType = h('select', {}, ...(Object.keys(DOC_TEXT) as DocType[]).map((k) => h('option', { value: k, selected: k === p.doc_type }, DOC_TEXT[k])));
        const docNum = text(p.doc_number, (v) => { p.doc_number = v; refresh(); }, { maxlength: 20, autocapitalize: 'characters' });
        docType.addEventListener('change', () => { p.doc_type = docType.value as DocType; if (p.doc_type === 'none') { p.doc_number = ''; docNum.value = ''; } refresh(); });
        const gk = h('input', { type: 'checkbox', checked: p.goalkeeper });
        gk.addEventListener('change', () => (p.goalkeeper = gk.checked));
        const first = text(p.first_name, (v) => { p.first_name = v; refresh(); }, { maxlength: 60 });
        const last = text(p.last_name, (v) => { p.last_name = settings.surnames ? v : v.slice(0, 1); refresh(); }, { maxlength: settings.surnames ? 80 : 1 });
        updaters.push(() => {
          const d = duplicateNumbers(draft.players);
          name.textContent = p.first_name ? shortName(p.first_name, p.last_name) : `Jugador ${draft.players.indexOf(p) + 1}`;
          hBirth.textContent = birthOutsideCategory(p.birth_date, cat) ? `Fuera de la categoría${cat ? ` (${Math.min(...cat.birthYears)}-${Math.max(...cat.birthYears)})` : ''}: revísala.` : '';
          hNum.textContent = p.number != null && d.has(p.number) ? 'Dorsal repetido' : '';
          hDoc.textContent = validDoc(p.doc_type, p.doc_number) ? '' : 'Formato no válido';
          if (p.doc_type === 'none') docNum.setAttribute('disabled', '');
          else if (!readOnly) docNum.removeAttribute('disabled');
        });
        return h(
          'div',
          { class: 'mti-jugador' },
          h('div', { class: 'mti-jugador__cab' }, name, readOnly ? null : h('button', { type: 'button', class: 'mti-enlace', onclick: () => { draft.players.splice(idx, 1); draw(); } }, 'Quitar')),
          h('div', { class: 'mti-rejilla' },
            field('Nombre', lock(first)),
            field(settings.surnames ? 'Apellidos' : 'Inicial del primer apellido', lock(last)),
            field('Fecha de nacimiento', lock(birth), hBirth),
            field('Dorsal (0-99)', lock(num), hNum),
            field('Documento', lock(docType)),
            field('Número de documento', lock(docNum), hDoc),
          ),
          h('label', { class: 'mti-casilla' }, lock(gk), ' Portero'),
        );
      };
      const draw = () => {
        updaters = [];
        list.replaceChildren(...draft.players.map(card));
        refresh();
      };
      draw();
      const add = h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => { draft.players.push({ first_name: '', last_name: '', number: null, goalkeeper: false, birth_date: '', doc_type: 'none', doc_number: '' }); draw(); } }, 'Añadir jugador');
      return [title, h('p', { class: 'mti-pista' }, 'Los menores de 14 años que no tengan documento pueden quedarse en «Sin documento». En la app solo se verá el nombre abreviado, el dorsal y si es portero.'), list, readOnly ? null : add];
    }

    function stepStaff(): Node[] {
      const list = h('div', {});
      const draw = () => {
        list.replaceChildren(
          ...draft.staff.map((s, idx) => {
            const role = h('select', {}, ...Object.entries(ROLE_TEXT).map(([k, v]) => h('option', { value: k, selected: k === s.role }, v)));
            role.addEventListener('change', () => (s.role = role.value as StaffMember['role']));
            return h('div', { class: 'mti-jugador' }, h('div', { class: 'mti-rejilla' }, field('Nombre y apellidos', lock(text(s.name, (v) => (s.name = v), { maxlength: 80 }))), field('Función', lock(role))), readOnly ? null : h('button', { type: 'button', class: 'mti-enlace', onclick: () => { draft.staff.splice(idx, 1); draw(); } }, 'Quitar'));
          }),
        );
      };
      draw();
      return [h('h2', {}, 'Cuerpo técnico'), h('p', { class: 'mti-pista' }, 'En la app solo se verá el nombre abreviado y la función.'), list, readOnly || draft.staff.length >= 8 ? null : h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => { draft.staff.push({ name: '', role: 'mister' }); draw(); } }, 'Añadir persona')];
    }

    function stepSend(): Node[] {
      const review = reviewTeam({ name: draft.name, category_id: draft.category_id, staff: draft.staff.filter((s) => s.name.trim()), players: draft.players, gk_colors: draft.gk_colors }, categoryOf(draft.category_id), settings.surnames);
      const check = h('input', { type: 'checkbox' });
      const send = h('button', { type: 'button', class: 'mti-boton', disabled: true, onclick: () => guard(async () => {
        await save();
        const r = await api.rpc<{ warnings: { code: string }[] }>('portal_send_team', { p_tournament: cfg.torneo, p_team: draft.id, p_consent: consent });
        await openTeam(draft.id);
        notify(`Enviado a la organización.${r.warnings.length ? ' Revisa los avisos.' : ''} Puedes seguir cambiando cosas hasta el cierre: vuelve a enviar cuando termines.`, 'ok');
      }) }, 'Enviar a la organización');
      const sync = () => { consent = check.checked; if (review.errors.length === 0 && consent) send.removeAttribute('disabled'); else send.setAttribute('disabled', ''); };
      check.addEventListener('change', sync);
      const summary = h('ul', { class: 'mti-resumen' },
        h('li', {}, `${draft.name || 'Sin nombre'} · ${categoryName(draft.category_id)}`),
        h('li', {}, `${draft.players.length} jugadores · ${draft.players.filter((p) => p.goalkeeper).length} porteros`),
        h('li', {}, `${draft.staff.filter((s) => s.name.trim()).length} del cuerpo técnico`),
        h('li', {}, `Logo: ${draft.logo_status === 'none' ? 'sin logo' : draft.logo_status === 'pending' ? 'pendiente de aprobar' : 'aprobado'}`),
      );
      return [
        h('h2', {}, 'Resumen'),
        summary,
        ...review.errors.map((e) => h('p', { class: 'mti-aviso mti-aviso--error' }, e)),
        ...review.warnings.map((w) => h('p', { class: 'mti-aviso mti-aviso--warn' }, w.text)),
        draft.sent_version != null ? h('p', { class: 'mti-pista' }, draft.data_version > draft.sent_version ? 'Tienes cambios sin enviar.' : 'Ya enviado. Si no cambias nada, no hace falta volver a enviar.') : null,
        readOnly || role === 'admin' ? null : h('label', { class: 'mti-casilla' }, check, ' Mi club cuenta con el consentimiento de las familias de los jugadores para facilitar estos datos a la organización.'),
        readOnly || role === 'admin' ? null : send,
      ];
    }
  }

  /* ───────── Organización ───────── */
  async function adminView() {
    const o = await api.rpc<{
      settings: Record<string, unknown>;
      managers: { user_id: string; name: string; active: boolean; teams: number }[];
      teams: (TeamSummary & { manager_name: string; verified: number; edited_after_send: boolean; sent_at: string | null })[];
    }>('portal_admin_overview', { p_tournament: cfg.torneo });
    settings = { closed: false, surnames: o.settings.surnames !== false, categories: (o.settings.categories as Category[]) ?? [], closesAt: o.settings.closesAt as string | undefined };
    const autoPublish = o.settings.autoPublish === true;
    let filterCat = '';
    let filterStatus = '';
    const list = h('div', {});
    const draw = () => {
      const rows = o.teams.filter((t) => (!filterCat || t.category_id === filterCat) && (!filterStatus || t.status === filterStatus));
      list.replaceChildren(
        ...rows.map((t) => h('div', { class: 'mti-tarjeta mti-tarjeta--fila' },
          h('strong', {}, `${t.name}${t.club ? ` · ${t.club}` : ''}`),
          h('span', {}, `${categoryName(t.category_id)} · ${t.players} jugadores · verificados ${t.verified}/${t.players} · ${t.manager_name}`),
          h('span', { class: `mti-estado mti-estado--${t.status}` }, STATUS_TEXT[t.status] + (t.edited_after_send ? ' · editado tras enviar' : '') + (t.logo_status === 'pending' ? ' · logo por aprobar' : '')),
          h('div', { class: 'mti-acciones' },
            h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(() => openTeam(t.id)) }, 'Ver y corregir'),
            h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(() => sheetView(t.id)) }, 'Hoja del campo'),
            t.status !== 'draft' ? h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(() => publishView(t.id, t.name)) }, t.status === 'published' ? 'Volver a publicar' : 'Publicar en la app') : null,
            t.logo_status === 'pending' ? h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => { await api.rpc('portal_admin_set_logo_status', { p_tournament: cfg.torneo, p_team: t.id, p_status: 'approved' }); await adminView(); }) }, 'Aprobar logo') : null,
          ),
        )),
        rows.length ? null : h('p', {}, 'No hay equipos con ese filtro.'),
      );
    };
    const cat = h('select', {}, h('option', { value: '' }, 'Todas las categorías'), ...settings.categories.map((c) => h('option', { value: c.id }, c.name)));
    cat.addEventListener('change', () => { filterCat = cat.value; draw(); });
    const st = h('select', {}, h('option', { value: '' }, 'Todos los estados'), ...['draft', 'sent', 'published'].map((s) => h('option', { value: s }, STATUS_TEXT[s])));
    st.addEventListener('change', () => { filterStatus = st.value; draw(); });
    draw();
    const count = (s: string) => o.teams.filter((t) => t.status === s).length;

    const closes = h('input', { type: 'datetime-local', value: settings.closesAt ? toLocalInput(settings.closesAt) : '' });
    const surn = h('input', { type: 'checkbox', checked: settings.surnames });
    const auto = h('input', { type: 'checkbox', checked: autoPublish });
    show(
      header('Organización'),
      h('p', { class: 'mti-lead' }, `${o.teams.length} equipos · ${count('draft')} borrador · ${count('sent')} enviados · ${count('published')} publicados · ${o.managers.length} responsables`),
      h('div', { class: 'mti-acciones' },
        cat, st,
        h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(exportCsv) }, 'Exportar CSV'),
        h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(accessLogView) }, 'Registro de accesos'),
      ),
      list,
      h('h2', {}, 'Ajustes'),
      field('Plazo de cierre', closes),
      h('label', { class: 'mti-casilla' }, surn, ' Pedir apellidos completos (si se desactiva, solo la inicial)'),
      h('label', { class: 'mti-casilla' }, auto, ' Sincronización automática: cada envío de un equipo se publica solo en la app (nunca quita jugadores). Apagada por defecto.'),
      h('button', { type: 'button', class: 'mti-boton', onclick: () => guard(async () => { await api.rpc('portal_admin_set_settings', { p_tournament: cfg.torneo, p_settings: { closesAt: closes.value ? new Date(closes.value).toISOString() : null, surnames: surn.checked, autoPublish: auto.checked } }); await adminView(); notify('Ajustes guardados.', 'ok'); }) }, 'Guardar ajustes'),
      h('h2', {}, 'Solicitudes y cuentas'),
      h('p', { class: 'mti-pista' }, `${o.managers.length} responsables con cuenta.`),
      h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(() => requestsView()) }, 'Solicitudes y cuentas'),
    );
  }

  /** Solicitudes de acceso y cuentas de responsables. La contraseña temporal solo se ve en el momento de aprobar o restablecer (no se guarda en claro) */
  async function requestsView(card?: { name: string; email: string; temp_password: string; expires_at: string }) {
    const r = await api.rpc<{
      open: boolean;
      requests: { id: string; name: string; email: string; club: string; status: 'pending' | 'approved' | 'rejected'; created_at: string }[];
      managers: { user_id: string; name: string; email: string; active: boolean; must_change: boolean; temp_expires_at: string | null }[];
    }>('portal_admin_requests', { p_tournament: cfg.torneo });
    // Equipos ya creados (p. ej. importados de archivos): los sin responsable se pueden asignar a una cuenta
    const ov = await api.rpc<{ teams: { id: string; name: string; category_id: string; manager_id: string | null; players: number }[] }>('portal_admin_overview', { p_tournament: cfg.torneo });
    const free = ov.teams.filter((x) => !x.manager_id);
    const assignBox = (m: { user_id: string; name: string }) => {
      const mine = ov.teams.filter((x) => x.manager_id === m.user_id);
      const pick = h('select', {}, h('option', { value: '' }, free.length ? 'Elige un equipo…' : 'No quedan equipos sin responsable'), ...free.map((x) => h('option', { value: x.id }, `${x.name} · ${x.category_id} · ${x.players} jugadores`)));
      return h('div', {},
        h('span', { class: 'mti-pista' }, mine.length ? `Equipos: ${mine.map((x) => `${x.name} (${x.players})`).join(', ')}` : 'Sin equipos asignados'),
        h('div', { class: 'mti-acciones' }, pick,
          h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => {
            if (!pick.value) return notify('Elige un equipo para asignarlo.');
            await api.rpc('portal_admin_assign_team', { p_tournament: cfg.torneo, p_team: pick.value, p_user: m.user_id });
            await requestsView();
            notify('Equipo asignado.', 'ok');
          }) }, 'Asignar equipo'),
          ...mine.map((x) => h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => {
            if (!confirm(`¿Quitar «${x.name}» a ${m.name}? El equipo y su plantilla se quedan sin responsable.`)) return;
            await api.rpc('portal_admin_assign_team', { p_tournament: cfg.torneo, p_team: x.id, p_user: null });
            await requestsView();
          }) }, `Quitar ${x.name}`))));
    };
    const url = `${location.origin}${location.pathname}`;
    const STATE: Record<string, string> = { pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada' };
    const code = h('input', { type: 'text', autocomplete: 'off', maxlength: 40, placeholder: r.open ? 'Escribe uno nuevo para cambiarlo' : 'Escribe el código para abrir las solicitudes' });
    const accessCard = (c: NonNullable<typeof card>) => {
      const link = mailtoLink(accessMail({ name: c.name, email: c.email, password: c.temp_password, url, expiresAt: c.expires_at, city: cfg.ciudad }));
      return h('div', { class: 'mti-aviso mti-aviso--ok', role: 'status' },
        h('strong', {}, `Cuenta de ${c.name}`),
        h('p', {}, `Usuario: ${c.email}`),
        h('p', {}, 'Contraseña temporal:'),
        h('p', { class: 'mti-clave' }, c.temp_password),
        h('p', { class: 'mti-pista' }, 'Aparece solo ahora: no se guarda. Si la pierdes, restablece la contraseña. Caduca a los 7 días y solo sirve para elegir la propia.'),
        link ? h('div', { class: 'mti-acciones' }, h('a', { class: 'mti-boton', href: link }, 'Enviar acceso')) : h('p', {}, 'El correo no es válido para enviarlo desde aquí.'));
    };
    const pending = r.requests.filter((q) => q.status === 'pending').length;
    show(
      header('Solicitudes y cuentas', () => void guard(async () => void (await adminView()))),
      card ? accessCard(card) : null,
      h('h2', {}, `Solicitudes${pending ? ` (${pending} pendientes)` : ''}`),
      r.requests.length === 0 ? h('p', {}, 'Todavía no hay solicitudes.') : null,
      ...r.requests.map((q) => h('div', { class: 'mti-tarjeta mti-tarjeta--fila' },
        h('strong', {}, `${q.name} · ${q.club}`),
        h('span', {}, `${q.email} · ${dateText(q.created_at)}`),
        h('span', { class: `mti-estado mti-estado--${q.status === 'approved' ? 'sent' : q.status}` }, STATE[q.status]),
        q.status === 'pending' ? h('div', { class: 'mti-acciones' },
          h('button', { type: 'button', class: 'mti-boton', onclick: () => guard(async () => {
            if (!confirm(`¿Aprobar a ${q.name} (${q.email})? Se crea su cuenta con una contraseña temporal.`)) return;
            const c = await api.rpc<{ name: string; email: string; temp_password: string; expires_at: string }>('portal_admin_approve_request', { p_tournament: cfg.torneo, p_request: q.id });
            await requestsView(c);
          }) }, 'Aprobar'),
          h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => {
            if (!confirm(`¿Rechazar la solicitud de ${q.name}? No se crea ninguna cuenta.`)) return;
            await api.rpc('portal_admin_reject_request', { p_tournament: cfg.torneo, p_request: q.id });
            await requestsView();
          }) }, 'Rechazar')) : null)),
      h('h2', {}, 'Cuentas de responsables'),
      r.managers.length === 0 ? h('p', {}, 'Todavía no hay cuentas.') : null,
      ...r.managers.map((m) => h('div', { class: 'mti-tarjeta mti-tarjeta--fila' },
        h('strong', {}, m.name),
        h('span', {}, `${m.email}${m.active ? '' : ' · desactivada'}`),
        assignBox(m),
        h('span', { class: 'mti-pista' }, m.must_change ? `Aún no ha elegido su contraseña${m.temp_expires_at ? ` · la temporal caduca el ${dateText(m.temp_expires_at)}` : ''}` : 'Ya eligió su contraseña'),
        h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => {
          if (!confirm(`¿Restablecer la contraseña de ${m.name}? La actual deja de valer, se cierra su sesión y recibirá otra temporal.`)) return;
          const c = await api.rpc<{ name: string; email: string; temp_password: string; expires_at: string }>('portal_admin_reset_password', { p_tournament: cfg.torneo, p_user: m.user_id });
          await requestsView(c);
        }) }, 'Restablecer contraseña'))),
      h('h2', {}, 'Código del torneo'),
      h('p', { class: 'mti-pista' }, r.open ? 'Las solicitudes están abiertas. El código no se puede volver a leer: si lo olvidas, pon uno nuevo.' : 'Las solicitudes están cerradas hasta que pongas un código.'),
      field('Código', code, 'Entre 6 y 40 caracteres; no distingue mayúsculas ni espacios. Compártelo solo con los clubes (nunca en un grupo abierto).'),
      h('div', { class: 'mti-acciones' },
        h('button', { type: 'button', class: 'mti-boton', onclick: () => guard(async () => { await api.rpc('portal_admin_set_access_code', { p_tournament: cfg.torneo, p_code: code.value }); await requestsView(); notify('Código guardado.', 'ok'); }) }, 'Guardar código'),
        r.open ? h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => { if (!confirm('¿Cerrar las solicitudes de acceso?')) return; await api.rpc('portal_admin_set_access_code', { p_tournament: cfg.torneo, p_code: '' }); await requestsView(); }) }, 'Cerrar solicitudes') : null),
    );
  }

  /** Vista previa y publicación en la app: solo se ve y se publica lo público (nombre abreviado, dorsal, portero, cuerpo técnico, colores, logo) */
  async function publishView(teamId: string, teamName: string) {
    type Plan = {
      team: { id: string; new: boolean; name: string; colors: { primary: string; secondary: string }; gk_colors?: { primary: string; secondary: string } | null };
      players: { add: { name: string; number: number }[]; update: { name: string; number: number; before: { name: string; number: number } }[]; out: { id: string; name: string; number: number; blocked: boolean }[]; same: number };
      staff: { name: string; role: string }[];
      logo: { status: string; will_publish: boolean };
    };
    const plan = await api.rpc<Plan>('portal_admin_publish_preview', { p_tournament: cfg.torneo, p_team: teamId });
    const candidates = plan.team.new ? await api.rpc<{ id: string; name: string; group: string }[]>('portal_admin_link_candidates', { p_tournament: cfg.torneo, p_team: teamId }) : [];
    const link = h('select', {}, h('option', { value: '' }, 'Equipo nuevo (sin plaza todavía)'), ...candidates.map((c) => h('option', { value: c.id }, `${c.name}${c.group ? ` · ${c.group}` : ''}`)));
    const remove = h('input', { type: 'checkbox' });
    const line = (txt: string) => h('li', {}, txt);
    const list = (title: string, items: string[]) => (items.length ? h('div', {}, h('h2', {}, `${title} (${items.length})`), h('ul', { class: 'mti-resumen' }, ...items.map(line))) : null);
    show(
      header(`Publicar: ${teamName}`, () => void guard(async () => void (await adminView()))),
      h('p', { class: 'mti-pista' }, plan.team.new ? 'Equipo nuevo en la app. La plaza del calendario la asigna la organización.' : 'Se publica sobre un equipo que ya está en la app (no cambia su nombre ni su plaza).'),
      plan.team.new && candidates.length
        ? h('div', {}, field('¿Es un equipo que ya está en la app?', link), h('button', { type: 'button', class: 'mti-boton mti-boton--sec', onclick: () => guard(async () => { if (!link.value) return notify('Elige un equipo para enlazarlo.'); await api.rpc('portal_admin_link_team', { p_tournament: cfg.torneo, p_team: teamId, p_public_team: link.value }); await publishView(teamId, teamName); }) }, 'Enlazar'))
        : null,
      list('Entran', plan.players.add.map((p) => `${p.number ?? '–'} · ${p.name}`)),
      list('Cambian', plan.players.update.map((p) => `${p.name}: dorsal ${p.before.number ?? '–'} → ${p.number ?? '–'}${p.before.name !== p.name ? `, antes «${p.before.name}»` : ''}`)),
      list('Salen', plan.players.out.map((p) => `${p.number ?? '–'} · ${p.name}${p.blocked ? ' · NO sale: tiene goles, tarjetas o votos' : ''}`)),
      h('p', {}, `${plan.players.same} jugadores sin cambios.`),
      list('Cuerpo técnico', plan.staff.map((s) => `${ROLE_TEXT[s.role] ?? s.role}: ${s.name}`)),
      h('p', {}, `Colores: ${plan.team.colors.primary} / ${plan.team.colors.secondary}`),
      h('p', {}, plan.team.gk_colors ? `Portero: ${plan.team.gk_colors.primary} / ${plan.team.gk_colors.secondary}` : 'Portero: sin equipación (en la app, camiseta neutra con «POR»).'),
      h('p', {}, plan.logo.will_publish ? 'Logo aprobado: se publica con el script local (copia el archivo al almacenamiento público).' : 'Logo: sin aprobar, no se publica.'),
      plan.players.out.length ? h('label', { class: 'mti-casilla' }, remove, ' Quitar también a quienes salen (nunca a quien tenga goles, tarjetas o votos)') : null,
      h('button', { type: 'button', class: 'mti-boton', onclick: () => guard(async () => {
        if (!confirm('¿Publicar estos cambios en la app?')) return;
        await api.rpc('portal_admin_publish', { p_tournament: cfg.torneo, p_team: teamId, p_remove_missing: remove.checked });
        await adminView();
        notify('Publicado en la app.', 'ok');
      }) }, 'Publicar en la app'),
    );
  }

  async function exportCsv() {
    const teams = await api.rpc<Team[]>('portal_admin_export', { p_tournament: cfg.torneo });
    const lines = [csvLine(['Equipo', 'Club', 'Categoría', 'Estado', 'Responsable', 'Correo', 'Teléfono', 'Nombre', 'Apellidos', 'Dorsal', 'Portero', 'Fecha de nacimiento', 'Tipo de documento', 'Documento', 'Verificado'])];
    for (const t of teams) {
      for (const p of t.players) lines.push(csvLine([t.name, t.club, categoryName(t.category_id), STATUS_TEXT[t.status], t.manager?.name, t.manager?.email, t.manager?.phone, p.first_name, p.last_name, p.number, p.goalkeeper ? 'Sí' : 'No', p.birth_date, DOC_TEXT[p.doc_type], p.doc_number, p.verified ? 'Sí' : 'No']));
    }
    if (!confirm('El archivo contiene datos personales de menores y es responsabilidad de la organización: no lo guardes en carpetas compartidas ni lo envíes por mensajería. ¿Descargar?')) return;
    const a = h('a', { href: URL.createObjectURL(new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })), download: 'myteaminfo-equipos.csv' });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function accessLogView() {
    const log = await api.rpc<{ at: string; kind: string; team_id: string | null; actor: string }[]>('portal_admin_access_log', { p_tournament: cfg.torneo, p_limit: 200 });
    show(header('Registro de accesos', () => void guard(async () => void (await adminView()))), h('p', { class: 'mti-pista' }, 'Cada consulta de la organización a datos personales de menores queda anotada (sin guardar los datos).'),
      ...log.map((l) => h('p', { class: 'mti-fila' }, `${dateText(l.at)} · ${l.kind} · equipo ${l.team_id ?? 'todos'} · ${l.actor?.slice(0, 8) ?? ''}`)));
  }

  /** Hoja del campo: imprimible, con la casilla «Verificado» de cada jugador (usable desde el móvil) */
  async function sheetView(teamId: string) {
    const [t] = await api.rpc<Team[]>('portal_admin_export', { p_tournament: cfg.torneo, p_team: teamId });
    show(
      header(`Hoja: ${t.name}`, () => void guard(async () => void (await adminView()))),
      h('p', { class: 'mti-pista mti-solo-pantalla' }, 'Datos personales de menores: imprime solo lo necesario y no dejes la hoja en el campo.'),
      h('p', {}, `${t.club} · ${categoryName(t.category_id)}`),
      h('table', { class: 'mti-tabla' },
        h('thead', {}, h('tr', {}, ...['Dorsal', 'Nombre', 'Nacimiento', 'Documento', 'Verificado'].map((c) => h('th', {}, c)))),
        h('tbody', {}, ...t.players.map((p) => {
          const box = h('input', { type: 'checkbox', checked: !!p.verified, 'aria-label': `Verificado: ${p.first_name}` });
          box.addEventListener('change', () => void guard(async () => { await api.rpc('portal_admin_verify_player', { p_tournament: cfg.torneo, p_team: t.id, p_player: p.id ?? '', p_verified: box.checked }); }));
          return h('tr', {}, h('td', {}, `${p.number ?? ''}${p.goalkeeper ? ' (P)' : ''}`), h('td', {}, `${p.first_name} ${p.last_name}`), h('td', {}, p.birth_date ?? ''), h('td', {}, p.doc_type === 'none' ? 'Sin documento' : `${DOC_TEXT[p.doc_type]} ${p.doc_number ?? ''}`), h('td', {}, box));
        })),
      ),
      h('button', { type: 'button', class: 'mti-boton mti-solo-pantalla', onclick: () => window.print() }, 'Imprimir'),
    );
  }

  // Arranque: con sesión guardada entra directamente
  if (api.signedIn) void enter().catch((e) => loginView(e instanceof Error ? e.message : undefined));
  else if (location.hash === '#solicitar') requestView();
  else loginView();
}

/* ───────── Utilidades de pantalla ───────── */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** Recorta al centro en cuadrado y reduce a 512 px (PNG): lo que se sube nunca es la foto original */
async function squarePng(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const size = Math.min(512, side);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.getContext('2d')!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  if (!blob) throw new PortalError('No se ha podido preparar el logo. Prueba con otra imagen.');
  return blob;
}

function shirtSvg(primary: string, secondary: string): SVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 120 110');
  svg.setAttribute('width', '120');
  svg.setAttribute('height', '110');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Camiseta con los colores elegidos');
  const body = document.createElementNS(ns, 'path');
  body.setAttribute('d', 'M38 8 L14 24 L4 52 L26 60 L30 46 L30 104 L90 104 L90 46 L94 60 L116 52 L106 24 L82 8 Q60 24 38 8 Z');
  body.setAttribute('fill', validHex(primary) ? primary : '#1863B8');
  const trim = document.createElementNS(ns, 'path');
  trim.setAttribute('d', 'M38 8 Q60 24 82 8 L76 4 Q60 16 44 4 Z');
  trim.setAttribute('fill', validHex(secondary) ? secondary : '#FFFFFF');
  const sleeveL = document.createElementNS(ns, 'path');
  sleeveL.setAttribute('d', 'M4 52 L26 60 L28 52 L10 44 Z');
  sleeveL.setAttribute('fill', validHex(secondary) ? secondary : '#FFFFFF');
  const sleeveR = document.createElementNS(ns, 'path');
  sleeveR.setAttribute('d', 'M116 52 L94 60 L92 52 L110 44 Z');
  sleeveR.setAttribute('fill', validHex(secondary) ? secondary : '#FFFFFF');
  svg.append(body, trim, sleeveL, sleeveR);
  return svg;
}

export type { Api };
