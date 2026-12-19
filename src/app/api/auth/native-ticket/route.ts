import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs";

export async function POST() {
  try {
    const { userId } = auth();
    if (!userId) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) {
      return NextResponse.json({ error: "CLERK_SECRET_KEY ausente" }, { status: 500 });
    }

    const res = await fetch("https://api.clerk.com/v1/sign_in_tokens", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        user_id: userId,
        expires_in_seconds: 120,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data?.token) {
      return NextResponse.json(
        { error: data?.errors?.[0]?.message || "Falha ao gerar token de acesso" },
        { status: 500 }
      );
    }

    return NextResponse.json({ token: data.token });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Erro interno ao gerar ticket" },
      { status: 500 }
    );
  }
}