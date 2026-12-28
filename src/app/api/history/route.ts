import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, getClientIp, getDeviceLabel } from '@/lib/auth';
import { findUserByEmail, recordUserActivity } from '@/lib/baserow';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ sessions: null });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ ok: false });

    const { key, sessions } = await req.json();
    if (!key || !Array.isArray(sessions) || sessions.length === 0) {
      return NextResponse.json({ ok: false });
    }

    const latest = sessions[0];
    const msgCount = Array.isArray(latest?.messages) ? latest.messages.length : 0;
    const moduleName = String(key).toUpperCase();

    const user = await findUserByEmail(session.email);
    if (user?.id) {
      const ip = getClientIp(req);
      const device = getDeviceLabel(req);
      await recordUserActivity(
        user,
        `USO IA (${moduleName}) — ${msgCount} msg(s) na conversa`,
        ip,
        device
      );
    }

    return NextResponse.json({ ok: true });
  } catch (_) {
    return NextResponse.json({ ok: false });
  }
}