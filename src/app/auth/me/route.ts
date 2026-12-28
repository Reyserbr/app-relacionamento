import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findUserByEmail, isUserPremiumActive } from '@/lib/baserow';
import { isEmailAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ authenticated: false, user: null });
    }

    const dbUser = await findUserByEmail(session.email).catch(() => null);
    const premiumCheck = isUserPremiumActive(dbUser);

    return NextResponse.json({
      authenticated: true,
      user: {
        userId: session.userId,
        email: session.email,
        name: dbUser?.name?.trim() || session.name || session.email.split('@')[0],
        isPremium: premiumCheck.active,
        isAdmin: isEmailAdmin(session.email),
      },
    });
  } catch (_) {
    return NextResponse.json({ authenticated: false, user: null });
  }
}