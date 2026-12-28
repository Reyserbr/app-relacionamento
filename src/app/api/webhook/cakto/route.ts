export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import {
  findUserByClerkId,
  findUserByEmail,
  markUserPremium,
  createUser,
  appendActivityLog,
  formatBrDateTime,
} from '@/lib/baserow';

export async function POST(request: NextRequest) {
  try {
    const webhookSecret = process.env.CAKTO_WEBHOOK_SECRET;
    const receivedSecret =
      request.headers.get('x-webhook-secret') ??
      request.nextUrl.searchParams.get('secret');

    if (webhookSecret && receivedSecret !== webhookSecret) {
      return NextResponse.json({ error: 'Secret inválido' }, { status: 403 });
    }

    const body = await request.json();
    const payload = body?.data ?? body;

    const email = String(
      payload?.customer?.email ??
        payload?.buyer?.email ??
        payload?.email ??
        body?.customer?.email ??
        ''
    )
      .trim()
      .toLowerCase();

    const customerName = String(
      payload?.customer?.name ?? payload?.buyer?.name ?? ''
    ).trim();

    const status = String(
      payload?.status ?? payload?.payment_status ?? body?.status ?? ''
    ).toLowerCase();

    const refUserId = String(
      payload?.src ??
        payload?.sck ??
        payload?.reference ??
        payload?.tracking?.src ??
        payload?.metadata?.src ??
        payload?.metadata?.clerk_user_id ??
        body?.src ??
        ''
    ).trim();

    const orderId = String(
      payload?.order_id ??
        payload?.transaction_id ??
        payload?.id ??
        body?.id ??
        ''
    ).trim();

    const statusAprovado = [
      'approved',
      'paid',
      'completed',
      'active',
      'aprovado',
      'pago',
    ].includes(status);

    if (!statusAprovado) {
      return NextResponse.json({ received: true, action: 'ignored', status });
    }

    const userIdentifier = email || refUserId;

    if (!userIdentifier) {
      return NextResponse.json({ received: true, warning: 'dados ausentes' }, { status: 200 });
    }

    let user = email ? await findUserByEmail(email) : null;
    if (!user && refUserId) {
      user = await findUserByClerkId(refUserId);
    }

    if (user?.id) {
      await markUserPremium(user.id, orderId, user.activity_log);
    } else {
      await createUser({
        clerk_user_id: email || refUserId,
        email: email || refUserId,
        name: customerName || undefined,
        is_premium: true,
        premium_since: new Date().toISOString().split('T')[0],
        referred_by: null,
        cakto_order_id: orderId,
        access_count: 0,
        last_access: formatBrDateTime(),
        activity_log: appendActivityLog(
          '',
          `COMPRA APROVADA NA CAKTO (Pedido: ${orderId || 'N/A'}) — Aguardando criação de senha`
        ),
      });
    }

    return NextResponse.json({
      received: true,
      action: 'premium_activated',
      user: userIdentifier,
    });
  } catch (error: any) {
    return NextResponse.json({ error: 'Erro interno no webhook' }, { status: 500 });
  }
}