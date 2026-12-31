// عميل حسابات ومزامنة: يتصل بـ api/ على النطاق نفسه. الزائر لا يرسل شيئًا.
import { sanitizeState } from './backup';
import type { AppState } from './types';

export interface AccountUser { id: number; username: string; phone: string; email: string | null; fullName: string; mustChange: boolean }
export type AuthMode = 'unknown' | 'guest' | 'user';

const API = 'api/index.php';
let csrf = '';
export const setCsrf = (c: string) => { csrf = c; };

async function call<T>(action: string, body?: unknown): Promise<T> {
  const r = await fetch(`${API}?action=${action}`, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({ ok: false, error: 'تعذر الاتصال بالخادم.' }));
  if (!r.ok || !data.ok) throw new Error(data.error || 'حدث خطأ، حاول مجددًا.');
  if (data.csrf) csrf = data.csrf;
  return data as T;
}

export const apiMe = () => call<{ user: AccountUser | null }>('me');
export const apiRegister = (d: { username: string; fullName: string; phone: string; email?: string; password: string }) =>
  call<{ user: AccountUser }>('register', d);
export const apiLogin = (identifier: string, password: string) =>
  call<{ user: AccountUser }>('login', { identifier, password });
export const apiLogout = () => call('logout', {});
export const apiChangePassword = (current: string, next: string) =>
  call<{ user: AccountUser }>('change-password', { current, new: next });
export const apiForgot = () => call<{ whatsapp: string | null }>('forgot-info');

export async function apiSync(state: AppState): Promise<{ state: AppState; rev: number }> {
  const d = await call<{ state: unknown; rev: number }>('sync', { state });
  const s = sanitizeState(d.state as Record<string, unknown>, []);
  if (!s) throw new Error('بيانات الخادم غير صالحة.');
  return { state: s, rev: d.rev };
}
