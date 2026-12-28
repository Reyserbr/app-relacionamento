import { NextRequest, NextResponse } from 'next/server';
import {
  findUserByEmail,
  recordUserLogin,
  isUserPremiumActive,
} from '@/lib/baserow';
import { verifyPassword } from '@/lib/password';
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
    const email = String(body?.email ?? '').trim().toLowerCase();
    const password = String(body?.password ?? '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Preencha seu e-mail e sua senha.' },
        { status: 400 }
      );
    }

    const user = await findUserByEmail(email);

    if (!user) {
      return NextResponse.json(
        { error: 'E-mail ou senha incorretos.' },
        { status: 401 }
      );
    }

    if (!user.password_hash || user.password_hash.trim() === '') {
      return NextResponse.json(
        {
          error:
            'Sua conta ainda não possui senha definida. Clique em "Criar conta" usando este mesmo e-mail para cadastrar uma senha e manter seu acesso.',
        },
        { status: 400 }
      );
    }

    const valid = verifyPassword(password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: 'E-mail ou senha incorretos.' },
        { status: 401 }
      );
    }

    const ip = getClientIp(req);
    const device = getDeviceLabel(req);
    const updatedUser = await recordUserLogin(user, ip, device);

    const displayName =
      updatedUser.name?.trim() || email.split('@')[0] || 'Usuário';

    const token = await createSessionToken({
      userId: updatedUser.clerk_user_id || email,
      email,
      name: displayName,
      rowId: Number(updatedUser.id || 0),
    });

    const premiumCheck = isUserPremiumActive(updatedUser);

    const res = NextResponse.json({
      ok: true,
      user: {
        userId: updatedUser.clerk_user_id || email,
        email,
        name: displayName,
        isPremium: premiumCheck.active,
        isAdmin: isEmailAdmin(email),
      },
    });

    res.cookies.set(getSessionCookieConfig(token));
    return res;
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao fazer login.' },
      { status: 500 }
    );
  }
}