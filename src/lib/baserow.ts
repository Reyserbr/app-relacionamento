/**
 * Utilitário centralizado para CRUD no Baserow via API REST.
 * Todas as chamadas ao Baserow passam por aqui.
 */

const BASEROW_API_URL = (process.env.BASEROW_API_URL ?? '').replace(/\/+$/, '');
const BASEROW_TOKEN = process.env.BASEROW_TOKEN ?? '';
const USERS_TABLE_ID = process.env.BASEROW_USERS_TABLE_ID ?? '';
const AFFILIATES_TABLE_ID = process.env.BASEROW_AFFILIATES_TABLE_ID ?? '';

function headers() {
  return {
    Authorization: `Token ${BASEROW_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

// ─── Tipos ────────────────────────────────────────────────────
export interface UserPremium {
  id?: number;
  clerk_user_id: string;
  email: string;
  name?: string;
  password_hash?: string;
  is_premium: boolean;
  premium_since: string | null;
  referred_by: string | null;
  cakto_order_id: string | null;
  access_count?: number;
  last_access?: string;
  last_ip?: string;
  activity_log?: string;
}

export interface Affiliate {
  id?: number;
  clerk_user_id: string;
  email: string;
  cakto_affiliate_link: string;
  is_active: boolean;
  total_referrals: number;
}

// ─── Helpers de Data e Auditoria (Horário de Brasília) ────────
export function formatBrDateTime(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(date);
  } catch (_) {
    return date.toISOString();
  }
}

export function appendActivityLog(
  existingLog: string | null | undefined,
  entry: string,
  maxLines = 80
): string {
  const stamp = formatBrDateTime();
  const newLine = `[${stamp} BRT] ${entry}`;
  const prevLines = String(existingLog ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return [newLine, ...prevLines].slice(0, maxLines).join('\n');
}

export function isUserPremiumActive(user: UserPremium | null): {
  active: boolean;
  expired: boolean;
  daysActive: number;
} {
  if (!user || !user.is_premium) {
    return { active: false, expired: false, daysActive: 0 };
  }

  if (user.premium_since) {
    let startDate: Date;
    const rawDate = String(user.premium_since).trim();

    if (rawDate.includes('/')) {
      const [day, month, year] = rawDate.split(' ')[0].split('/');
      startDate = new Date(Number(year), Number(month) - 1, Number(day));
    } else {
      startDate = new Date(rawDate);
    }

    if (!isNaN(startDate.getTime())) {
      const diffMs = Date.now() - startDate.getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      if (diffDays > 30) {
        return { active: false, expired: true, daysActive: Math.floor(diffDays) };
      }
      return { active: true, expired: false, daysActive: Math.max(0, Math.floor(diffDays)) };
    }
  }

  return { active: true, expired: false, daysActive: 0 };
}

// ─── Funções genéricas ────────────────────────────────────────
async function listRows(tableId: string, searchValue?: string): Promise<any[]> {
  let url = `${BASEROW_API_URL}/api/database/rows/table/${tableId}/?user_field_names=true&size=200`;
  if (searchValue) {
    url += `&search=${encodeURIComponent(searchValue)}`;
  }
  const res = await fetch(url, { headers: headers(), cache: 'no-store' });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Baserow listRows falhou (${res.status}): ${err}`);
  }
  const data = await res.json();
  return data?.results ?? [];
}

async function getRowById(tableId: string, rowId: number): Promise<any | null> {
  const res = await fetch(
    `${BASEROW_API_URL}/api/database/rows/table/${tableId}/${rowId}/?user_field_names=true`,
    { headers: headers(), cache: 'no-store' }
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Baserow getRowById falhou (${res.status}): ${err}`);
  }
  return res.json();
}

async function createRow(tableId: string, fields: Record<string, any>): Promise<any> {
  const res = await fetch(
    `${BASEROW_API_URL}/api/database/rows/table/${tableId}/?user_field_names=true`,
    {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(fields),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Baserow createRow falhou (${res.status}): ${err}`);
  }
  return res.json();
}

async function updateRow(tableId: string, rowId: number, fields: Record<string, any>): Promise<any> {
  const res = await fetch(
    `${BASEROW_API_URL}/api/database/rows/table/${tableId}/${rowId}/?user_field_names=true`,
    {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify(fields),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Baserow updateRow falhou (${res.status}): ${err}`);
  }
  return res.json();
}

// ─── Funções específicas: users_premium ───────────────────────

/** Busca usuário pelo e-mail (normalizado) */
export async function findUserByEmail(email: string): Promise<UserPremium | null> {
  const normalized = String(email ?? '').trim().toLowerCase();
  if (!normalized) return null;

  const rows = await listRows(USERS_TABLE_ID, normalized);
  const match = rows?.find(
    (r: any) =>
      String(r?.email ?? '').trim().toLowerCase() === normalized ||
      String(r?.clerk_user_id ?? '').trim().toLowerCase() === normalized
  );
  return (match as UserPremium) ?? null;
}

/** Busca usuário pelo ID ou e-mail (mantido por compatibilidade) */
export async function findUserByClerkId(identifier: string): Promise<UserPremium | null> {
  const normalized = String(identifier ?? '').trim().toLowerCase();
  if (!normalized) return null;

  const rows = await listRows(USERS_TABLE_ID, normalized);
  const match = rows?.find(
    (r: any) =>
      String(r?.clerk_user_id ?? '').trim().toLowerCase() === normalized ||
      String(r?.email ?? '').trim().toLowerCase() === normalized
  );
  return (match as UserPremium) ?? null;
}

/** Busca usuário diretamente pelo ID da linha no Baserow */
export async function findUserByRowId(rowId: number): Promise<UserPremium | null> {
  return (await getRowById(USERS_TABLE_ID, rowId)) as UserPremium | null;
}

/** Cria registro de usuário no Baserow */
export async function createUser(
  user: Partial<UserPremium> & {
    clerk_user_id: string;
    email: string;
    is_premium: boolean;
  }
): Promise<UserPremium> {
  return createRow(USERS_TABLE_ID, user);
}

/** Atualiza campos do usuário no Baserow */
export async function updateUser(
  rowId: number,
  fields: Partial<UserPremium>
): Promise<UserPremium> {
  return updateRow(USERS_TABLE_ID, rowId, fields);
}

/** Registra acesso (login) com incremento de contador, IP e log anti-MED */
export async function recordUserLogin(
  user: UserPremium,
  ip: string,
  device: string
): Promise<UserPremium> {
  if (!user.id) return user;
  const nextCount = Number(user.access_count || 0) + 1;
  const nowStr = formatBrDateTime();
  const nextLog = appendActivityLog(
    user.activity_log,
    `LOGIN #${nextCount} | IP: ${ip} | Dispositivo: ${device}`
  );

  return updateUser(user.id, {
    access_count: nextCount,
    last_access: nowStr,
    last_ip: ip,
    activity_log: nextLog,
  });
}

/** Registra atividade de uso real da plataforma (prova de consumo contra MED/chargeback) */
export async function recordUserActivity(
  user: UserPremium,
  actionLabel: string,
  ip: string,
  device: string
): Promise<UserPremium> {
  if (!user.id) return user;
  const nowStr = formatBrDateTime();
  const nextLog = appendActivityLog(
    user.activity_log,
    `${actionLabel} | IP: ${ip} | Dispositivo: ${device}`
  );

  return updateUser(user.id, {
    last_access: nowStr,
    last_ip: ip,
    activity_log: nextLog,
  });
}

/** Marca usuário como premium via webhook Cakto */
export async function markUserPremium(
  rowId: number,
  caktoOrderId: string,
  existingLog?: string | null
): Promise<any> {
  const nextLog = appendActivityLog(
    existingLog,
    `PREMIUM ATIVADO (Webhook Cakto | Pedido: ${caktoOrderId || 'N/A'})`
  );
  return updateRow(USERS_TABLE_ID, rowId, {
    is_premium: true,
    premium_since: new Date().toISOString().split('T')[0],
    cakto_order_id: caktoOrderId,
    activity_log: nextLog,
  });
}

/** Ativa ou desativa Premium manualmente pelo Painel Admin */
export async function setUserPremiumAdmin(
  rowId: number,
  isPremium: boolean,
  adminEmail: string,
  existingLog?: string | null
): Promise<UserPremium> {
  const nextLog = appendActivityLog(
    existingLog,
    isPremium
      ? `PREMIUM ATIVADO PELO ADMIN (${adminEmail})`
      : `PREMIUM DESATIVADO PELO ADMIN (${adminEmail})`
  );

  const fields: Partial<UserPremium> = {
    is_premium: isPremium,
    activity_log: nextLog,
  };

  if (isPremium) {
    fields.premium_since = new Date().toISOString().split('T')[0];
  }

  return updateUser(rowId, fields);
}

// ─── Funções específicas: affiliates ──────────────────────────

/** Busca afiliado pelo clerk_user_id (ou e-mail) */
export async function findAffiliateByClerkId(identifier: string): Promise<Affiliate | null> {
  const rawId = String(identifier ?? '').trim();
  if (!rawId) return null;

  const rows = await listRows(AFFILIATES_TABLE_ID, rawId);
  const lower = rawId.toLowerCase();
  const match = rows?.find(
    (r: any) =>
      String(r?.clerk_user_id ?? '').trim() === rawId ||
      String(r?.clerk_user_id ?? '').trim().toLowerCase() === lower ||
      String(r?.email ?? '').trim().toLowerCase() === lower
  );
  return (match as Affiliate) ?? null;
}

/** Registra um novo afiliado */
export async function createAffiliate(affiliate: Omit<Affiliate, 'id'>): Promise<Affiliate> {
  return createRow(AFFILIATES_TABLE_ID, affiliate);
}

/** Atualiza dados do afiliado */
export async function updateAffiliate(rowId: number, fields: Partial<Affiliate>): Promise<any> {
  return updateRow(AFFILIATES_TABLE_ID, rowId, fields);
}

/** Busca afiliado (retorna APENAS o link já aprovado pelo Admin) */
export async function findAffiliateLink(referrerId: string): Promise<string | null> {
  const affiliate = await findAffiliateByClerkId(referrerId);
  if (!affiliate || !affiliate.is_active || !affiliate.cakto_affiliate_link) return null;

  const raw = String(affiliate.cakto_affiliate_link).trim();
  if (raw.startsWith('PENDING::') || raw === 'SYSTEM_CONFIG') return null;

  if (raw.includes('||PENDING::')) {
    const approvedUrl = raw.split('||PENDING::')[0].trim();
    return approvedUrl || null;
  }

  return raw;
}

/** Incrementa o total_referrals de um afiliado */
export async function incrementReferrals(identifier: string): Promise<void> {
  const affiliate = await findAffiliateByClerkId(identifier);
  if (affiliate?.id) {
    await updateRow(AFFILIATES_TABLE_ID, affiliate.id, {
      total_referrals: (affiliate?.total_referrals ?? 0) + 1,
    });
  }
}

// ─── Funções para o painel de administração ───────────────────

/** Lista todos os afiliados cadastrados */
export async function listAllAffiliates(): Promise<Affiliate[]> {
  const rows = await listRows(AFFILIATES_TABLE_ID);
  return (rows ?? []) as Affiliate[];
}

/** Lista todos os usuários cadastrados */
export async function listAllUsers(): Promise<UserPremium[]> {
  const rows = await listRows(USERS_TABLE_ID);
  return (rows ?? []) as UserPremium[];
}

/** Ativa ou desativa um afiliado pelo id da linha */
export async function setAffiliateActive(rowId: number, isActive: boolean): Promise<any> {
  return updateRow(AFFILIATES_TABLE_ID, rowId, { is_active: isActive });
}