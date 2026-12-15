/**
 * MyTeamInfo: lógica pura del portal de equipos (sin DOM ni red), con pruebas en `logic.test.ts`.
 * Las mismas reglas están en el servidor (funciones `portal_*` de Supabase): esto solo da avisos al instante.
 */

export type DocType = 'none' | 'dni' | 'nie' | 'passport';

export interface PlayerDraft {
  id?: string;
  first_name: string;
  last_name: string;
  number: number | null;
  goalkeeper: boolean;
  birth_date: string;
  doc_type: DocType;
  doc_number: string;
  verified?: boolean;
}

export interface Category {
  id: string;
  name: string;
  birthYears: number[];
  min?: number;
  max?: number;
}

const LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

export const normDoc = (v: string): string => v.replace(/[\s.-]/g, '').toUpperCase();

/** DNI y NIE con su letra de control; pasaporte: 5-15 letras o cifras; sin documento: vacío */
export function validDoc(type: DocType, number: string): boolean {
  const n = normDoc(number);
  if (type === 'none') return n === '';
  if (n === '') return false;
  if (type === 'dni') return /^[0-9]{8}[A-Z]$/.test(n) && LETTERS[Number(n.slice(0, 8)) % 23] === n[8];
  if (type === 'nie') {
    if (!/^[XYZ][0-9]{7}[A-Z]$/.test(n)) return false;
    return LETTERS[Number('XYZ'.indexOf(n[0]) + n.slice(1, 8)) % 23] === n[8];
  }
  return /^[A-Z0-9]{5,15}$/.test(n);
}

/** Años de nacimiento de cada categoría de la temporada: el aviso (no bloqueo) de "fuera de categoría" */
export function birthOutsideCategory(birthDate: string, category: Category | undefined): boolean {
  if (!category || !birthDate) return false;
  const year = Number(birthDate.slice(0, 4));
  const [from, to] = [Math.min(...category.birthYears), Math.max(...category.birthYears)];
  return Number.isFinite(year) && (year < from || year > to);
}

const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'i', 'da', 'van', 'von']);

/** "Julián G." (nombre e inicial del primer apellido): lo que verá el público; la publicación lo calcula con la misma regla */
export function shortName(first: string, last: string): string {
  const name = first.trim().replace(/\s+/g, ' ');
  const word = last.trim().split(/\s+/).find((w) => w && !PARTICLES.has(w.toLowerCase()));
  return word ? `${name} ${word[0].toUpperCase()}.` : name;
}

export function duplicateNumbers(players: Pick<PlayerDraft, 'number'>[]): Set<number> {
  const seen = new Set<number>();
  const dup = new Set<number>();
  for (const p of players) {
    if (p.number == null) continue;
    (seen.has(p.number) ? dup : seen).add(p.number);
  }
  return dup;
}

export interface Warning {
  code: string;
  text: string;
}

/** Resumen antes de enviar: errores que impiden enviar y avisos que no (recuentos, sin nombres) */
export function reviewTeam(
  team: { name: string; category_id: string; staff: unknown[]; players: PlayerDraft[]; gk_colors?: { primary: string; secondary: string } | null },
  category: Category | undefined,
  surnames: boolean,
): { errors: string[]; warnings: Warning[] } {
  const errors: string[] = [];
  const warnings: Warning[] = [];
  const ps = team.players;
  if (!category) errors.push('Elige la categoría del equipo.');
  if (ps.length === 0) errors.push('Añade al menos un jugador.');
  if (ps.some((p) => !p.first_name.trim())) errors.push('Todos los jugadores necesitan nombre.');
  if (surnames && ps.some((p) => !p.last_name.trim())) errors.push('Todos los jugadores necesitan apellidos.');
  if (ps.some((p) => p.number == null)) errors.push('Todos los jugadores necesitan dorsal.');
  if (ps.some((p) => !p.birth_date)) errors.push('Todos los jugadores necesitan fecha de nacimiento.');
  if (ps.some((p) => p.goalkeeper) && !(team.gk_colors && validHex(team.gk_colors.primary) && validHex(team.gk_colors.secondary))) errors.push('Elige la equipación del portero (paso Colores).');
  const dups = duplicateNumbers(ps);
  if (dups.size) errors.push(`Dorsales repetidos: ${[...dups].sort((a, b) => a - b).join(', ')}.`);
  if (ps.some((p) => !validDoc(p.doc_type, p.doc_number))) errors.push('Hay documentos con un formato no válido (DNI, NIE o pasaporte).');
  if (category?.min != null && ps.length < category.min) warnings.push({ code: 'few_players', text: `Tienes ${ps.length} jugadores; lo habitual en ${category.name} es al menos ${category.min}.` });
  if (category?.max != null && ps.length > category.max) warnings.push({ code: 'many_players', text: `Tienes ${ps.length} jugadores; el máximo en ${category.name} es ${category.max}.` });
  if (!ps.some((p) => p.goalkeeper)) warnings.push({ code: 'no_goalkeeper', text: 'No has marcado ningún portero.' });
  if (team.staff.length === 0) warnings.push({ code: 'no_staff', text: 'No has añadido cuerpo técnico.' });
  const outside = ps.filter((p) => birthOutsideCategory(p.birth_date, category)).length;
  if (outside) warnings.push({ code: 'birth_outside_category', text: `${outside} jugador${outside === 1 ? '' : 'es'} con fecha de nacimiento fuera de la categoría${category ? ` (${Math.min(...category.birthYears)}-${Math.max(...category.birthYears)})` : ''}.` });
  return { errors, warnings };
}

export const validHex = (v: string): boolean => /^#[0-9a-fA-F]{6}$/.test(v);

/** Mensaje del servidor → texto para el responsable */
export function friendly(message: string): string {
  if (/^VERSION/.test(message)) return 'El equipo ha cambiado desde que lo abriste (otra pestaña o la organización). Recarga la página para ver lo último.';
  if (/Invalid login credentials|invalid_grant/i.test(message)) return 'Usuario o contraseña incorrectos.';
  if (/rate limit|too many/i.test(message)) return 'Demasiados intentos. Espera unos minutos y vuelve a probar.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return 'No hay conexión. Comprueba tu red y vuelve a intentarlo.';
  if (/JWT|expired|not authenticated/i.test(message)) return 'Tu sesión ha caducado. Vuelve a entrar.';
  return message;
}

/** CSV de la exportación de la organización (valores entre comillas; sin fórmulas peligrosas al abrir en Excel) */
export function csvLine(cells: (string | number | boolean | null | undefined)[]): string {
  return cells
    .map((c) => {
      let v = c == null ? '' : String(c);
      if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
      return `"${v.replace(/"/g, '""')}"`;
    })
    .join(',');
}
