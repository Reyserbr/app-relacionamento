import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findUserByEmail, isUserPremiumActive } from '@/lib/baserow';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ isPremium: false, reason: 'not_logged_in' });
    }

    const user = await findUserByEmail(session.email);
    const check = isUserPremiumActive(user);

    if (!user || !user.is_premium) {
      return NextResponse.json({ isPremium: false, reason: 'not_premium_in_baserow' });
    }

    if (check.expired) {
      return NextResponse.json({
        isPremium: false,
        expired: true,
        daysActive: check.daysActive,
      });
    }

    return NextResponse.json({ isPremium: true });
  } catch (e: any) {
    return NextResponse.json({ isPremium: false, error: e?.message });
  }
}