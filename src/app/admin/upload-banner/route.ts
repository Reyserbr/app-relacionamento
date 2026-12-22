import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isCurrentUserAdmin } from "@/lib/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
];

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    const isAdmin = await isCurrentUserAdmin();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 403 });
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json(
        {
          error:
            "Vercel Blob ainda não conectado. Ative o Storage > Blob no painel da Vercel e faça um redeploy.",
        },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file || typeof (file as any).arrayBuffer !== "function") {
      return NextResponse.json(
        { error: "Nenhuma imagem recebida." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Formato inválido. Envie JPG, PNG, WEBP ou GIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Imagem muito pesada. O limite é 5 MB." },
        { status: 400 }
      );
    }

    const safeName = (file.name || "banner.jpg")
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "-");

    const filePath = `banners/${Date.now()}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const blob = await put(filePath, buffer, {
      access: "public",
      contentType: file.type,
    });

    return NextResponse.json({ ok: true, url: blob.url });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Erro ao enviar imagem." },
      { status: 500 }
    );
  }
}