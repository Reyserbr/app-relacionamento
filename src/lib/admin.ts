import { getSessionUser } from '@/lib/auth';

const DEFAULT_ADMIN = 'oitavo.reefrota@gmail.com';

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? DEFAULT_ADMIN;
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAdmin(email?: string | null): boolean {
  if (!email) return false;
  return getAdminEmails().includes(email.trim().toLowerCase());
}

/** Retorna o e-mail do usuário logado, ou null. */
export async function getCurrentUserEmail(): Promise<string | null> {
  const session = await getSessionUser();
  return session?.email ? session.email.toLowerCase() : null;
}

/** Retorna true se o usuário logado for administrador. */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const email = await getCurrentUserEmail();
  if (!email) return false;
  return isEmailAdmin(email);
}