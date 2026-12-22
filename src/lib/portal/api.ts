/**
 * MyTeamInfo: cliente mínimo de Supabase por `fetch` (sin dependencias). La clave `anon` es pública por diseño (como la de la app);
 * lo que protege los datos son las funciones `portal_*` del servidor, que comprueban quién llama. La sesión vive en sessionStorage
 * (se borra al cerrar la pestaña). Nunca se guardan datos de jugadores en el navegador.
 */
import { friendly } from './logic.ts';

export interface Config {
  url: string;
  key: string;
  domain: string;
  torneo: string;
  ciudad: 'Madrid' | 'Barcelona';
}

interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

const STORE = 'mti-session';

export class PortalError extends Error {}

export function createApi(cfg: Config) {
  let session: Session | null = null;
  try {
    session = JSON.parse(sessionStorage.getItem(STORE) ?? 'null');
  } catch {
    session = null;
  }

  const save = (s: Session | null) => {
    session = s;
    if (s) sessionStorage.setItem(STORE, JSON.stringify(s));
    else sessionStorage.removeItem(STORE);
  };

  async function raw(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('apikey', cfg.key);
    if (init.auth !== false) {
      await refreshIfNeeded();
      headers.set('Authorization', `Bearer ${session?.access_token ?? cfg.key}`);
    }
    try {
      return await fetch(`${cfg.url}${path}`, { ...init, headers });
    } catch (e) {
      throw new PortalError(friendly(e instanceof Error ? e.message : String(e)));
    }
  }

  async function failure(res: Response): Promise<PortalError> {
    let msg = `Error ${res.status}`;
    try {
      const body = await res.json();
      msg = body.message ?? body.msg ?? body.error_description ?? body.error ?? msg;
    } catch {
      /* sin cuerpo */
    }
    return new PortalError(friendly(String(msg)));
  }

  async function refreshIfNeeded() {
    if (!session || session.expires_at - 60 > Date.now() / 1000) return;
    const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: cfg.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    }).catch(() => null);
    if (!res?.ok) return void save(null);
    const j = await res.json();
    save({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at });
  }

  return {
    get signedIn() {
      return !!session;
    },
    async signIn(user: string, password: string) {
      const email = user.includes('@') ? user.trim().toLowerCase() : `${user.trim().toLowerCase()}@${cfg.domain}`;
      const res = await raw('/auth/v1/token?grant_type=password', {
        method: 'POST',
        auth: false,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw await failure(res);
      const j = await res.json();
      save({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at });
    },
    /** Cierra solo esta sesión (scope local), nunca las de otros móviles de la misma cuenta */
    async signOut() {
      if (session) await raw('/auth/v1/logout?scope=local', { method: 'POST' }).catch(() => undefined);
      save(null);
    },
    async rpc<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
      const res = await raw(`/rest/v1/rpc/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
      if (res.status === 401) save(null);
      if (!res.ok) throw await failure(res);
      const text = await res.text();
      return (text ? JSON.parse(text) : null) as T;
    },
    async uploadLogo(path: string, blob: Blob) {
      const res = await raw(`/storage/v1/object/portal-logos/${path}`, { method: 'POST', headers: { 'Content-Type': blob.type, 'x-upsert': 'true', 'cache-control': '3600' }, body: blob });
      if (!res.ok) throw await failure(res);
    },
    async logoUrl(path: string): Promise<string | null> {
      const res = await raw(`/storage/v1/object/sign/portal-logos/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600 }) });
      if (!res.ok) return null;
      const j = await res.json();
      return j.signedURL ? `${cfg.url}/storage/v1${j.signedURL}` : null;
    },
  };
}

export type Api = ReturnType<typeof createApi>;
