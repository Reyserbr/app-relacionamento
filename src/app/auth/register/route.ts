import { NextRequest, NextResponse } from 'next/server';
import {
  findUserByEmail,
  createUser,
  updateUser,
  formatBrDateTime,
  appendActivityLog,
  isUserPremiumActive,
} from '@/lib/baserow';
import { hashPassword } from '@/lib/password';
import { createSessionToken } from '@/lib/session';
import {
  getClientIp,
  getDeviceLabel,
  getSessionCookieConfig,
} from '@/lib/auth';
import { isEmailAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name ?? '').trim();
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');
    const referredBy = String(body?.referredBy ?? '').trim() || null;

    if (name.length < 2) {
      return NextResponse.json(
        { error: 'Informe seu nome completo (mínimo 2 caracteres).' },
        { status: 400 }
      );
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Digite um endereço de e-mail válido.' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'A senha precisa ter pelo menos 6 caracteres.' },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const device = getDeviceLabel(req);
    const nowStr = formatBrDateTime();
    const passwordHash = hashPassword(password);

    const existing = await findUserByEmail(email);

    let savedUser;

    if (existing?.id) {
      if (existing.password_hash && existing.password_hash.trim() !== '') {
        return NextResponse.json(
          { error: 'Este e-mail já possui uma conta cadastrada. Faça login.' },
          { status: 409 }
        );
      }

      const nextCount = Number(existing.access_count || 0) + 1;
      const nextLog = appendActivityLog(
        existing.activity_log,
        `SENHA CRIADA / CONTA ATIVADA #${nextCount} | IP: ${ip} | Dispositivo: ${device}`
      );

      savedUser = await updateUser(existing.id, {
        clerk_user_id: existing.clerk_user_id || email,
        email,
        name,
        password_hash: passwordHash,
        referred_by: existing.referred_by || referredBy,
        access_count: nextCount,
        last_access: nowStr,
        last_ip: ip,
        activity_log: nextLog,
      });
    } else {
      const firstLog = appendActivityLog(
        '',
        `CADASTRO REALIZADO (#1) | IP: ${ip} | Dispositivo: ${device}`
      );

      savedUser = await createUser({
        clerk_user_id: email,
        email,
        name,
        password_hash: passwordHash,
        is_premium: false,
        premium_since: null,
        referred_by: referredBy,
        cakto_order_id: null,
        access_count: 1,
        last_access: nowStr,
        last_ip: ip,
        activity_log: firstLog,
      });
    }

    const token = await createSessionToken({
      userId: savedUser.clerk_user_id || email,
      email,
      name: savedUser.name || name,
      rowId: Number(savedUser.id || 0),
    });

    const premiumCheck = isUserPremiumActive(savedUser);

    const res = NextResponse.json({
      ok: true,
      user: {
        userId: savedUser.clerk_user_id || email,
        email,
        name: savedUser.name || name,
        isPremium: premiumCheck.active,
        isAdmin: isEmailAdmin(email),
      },
    });

    res.cookies.set(getSessionCookieConfig(token));
    return res;
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao criar conta. Tente novamente.' },
      { status: 500 }
    );
  }
}