import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isCurrentUserAdmin } from "@/lib/admin";

export async function POST(req: NextRequest) {
  try {
    const isAdmin = await isCurrentUserAdmin();
    if (!isAdmin) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 403 });
    }

    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      return NextResponse.json(
        {
          error:
            "Vercel Blob ainda não ativado. Na Vercel, abra Storage → Create Database → Blob e conecte ao projeto.",
        },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "Nenhuma imagem selecionada." }, { status: 400 });
    }

    if (file.size > 4.5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "A imagem deve ter no máximo 4,5 MB." },
        { status: 400 }
      );
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    const contentType = file.type || "image/jpeg";
    if (!allowedTypes.includes(contentType)) {
      return NextResponse.json(
        { error: "Formato inválido. Use JPG, PNG, WEBP ou GIF." },
        { status: 400 }
      );
    }

    const ext = contentType.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
    const folder = String(formData.get("folder") || "banners").replace(/[^a-z0-9_-]/gi, "");
    const filename = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const blob = await put(filename, buffer, {
      access: "public",
      contentType,
    });

    return NextResponse.json({ url: blob.url });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Erro ao enviar imagem." },
      { status: 500 }
    );
  }
}