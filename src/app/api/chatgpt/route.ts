import { NextResponse } from "next/server";
import { LILITH_PROMPT, RECONQUISTA_PROMPT, MISTICO_PROMPT } from "./prompts";

export const runtime = "edge";

function extractFollowUp(rawReply: string): {
  cleanReply: string;
  followup: { delayHours: number; message: string } | null;
} {
  const regex =
    /\[\[FOLLOWUP_HOURS:\s*(\d+)\s*\|\s*FOLLOWUP_MSG:\s*([\s\S]*?)\]\]/i;
  const match = rawReply.match(regex);
  if (!match) {
    return { cleanReply: rawReply.trim(), followup: null };
  }

  const rawHours = parseInt(match[1], 10);
  const rawMsg = (match[2] || "").replace(/\s+/g, " ").trim().slice(0, 180);
  const cleanReply = rawReply.replace(regex, "").trim();

  if (!Number.isFinite(rawHours) || rawHours <= 0 || !rawMsg) {
    return { cleanReply, followup: null };
  }

  const delayHours = Math.min(168, Math.max(1, rawHours));
  return {
    cleanReply,
    followup: {
      delayHours,
      message: rawMsg,
    },
  };
}

export async function POST(req: Request) {
  try {
    const { messages, agent, isPremium } = await req.json();
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        reply: "Erro: GEMINI_API_KEY não encontrada na Vercel.",
      });
    }

    const isReconquista = agent === "reconquista";
    const isMistico = agent === "mistico";

    let systemPrompt = LILITH_PROMPT;
    let modelConfirmation =
      "Entendido. Serei a Lilith, conselheira geral de conversas e relacionamentos.";

    if (isReconquista) {
      systemPrompt = RECONQUISTA_PROMPT;
      modelConfirmation =
        "Entendido. Atuarei como a Especialista Avançada em Reconquista.";
    }

    if (isMistico) {
      systemPrompt = MISTICO_PROMPT;
      modelConfirmation =
        "Entendido. Atuarei como o Astrólogo e Oráculo do Amor.";
    }

    if (isPremium) {
      systemPrompt = systemPrompt
        .replace(/Nunca entregue[\s\S]*$/i, "")
        .replace(/No modo gratuito[\s\S]*$/i, "")
        .replace(/NUNCA revele[\s\S]*$/i, "");

      systemPrompt += `\n\n**PLANO DE AÇÃO COMPLETO E MENSAGEM PRONTA (MODO VIP ATIVO):**
- O usuário é ASSINANTE VIP PREMIUM. Está PROIBIDO pedir para ele desbloquear qualquer plano ou esconder informações.
- Entregue AGORA o passo a passo prático completo da estratégia, a rotina detalhada (o que fazer, postura, posicionamento) e escreva entre aspas o TEXTO EXATO DA MENSAGEM pronta para copiar e enviar (ou a leitura completa se for astrologia).`;

      modelConfirmation =
        "Entendido! O usuário já é Assinante VIP Premium. Vou entregar imediatamente a orientação completa e a mensagem exata pronta para copiar e colar.";
    } else {
      systemPrompt += `\n\n[REGRA DE MODO GRATUITO]:
Entregue análises claras, empáticas e úteis sobre o relato. Quando for o módulo especializado (Reconquista ou Oráculo), entregue o diagnóstico comportamental inicial, reservando protocolos completos e roteiros finais avançados para o acesso completo.`;
    }

    // Diferenciação de profundidade entre Lilith (IA Geral) e Operação Reconquista (Especializada)
    if (!isReconquista && !isMistico) {
      systemPrompt += `\n\n[ESCOPO DA LILITH — IA GERAL]:
- Você é a IA geral do aplicativo para conversas, paquera, Instagram, apps de namoro, red flags e conselhos gerais de relacionamento.
- Se o usuário trouxer um caso de término ou pedir ajuda para reconquistar um(a) ex: ajude normalmente de forma acolhedora, mas com orientações BÁSICAS e GENÉRICAS (erros comuns a evitar, postura calma e conselho inicial).
- NÃO entregue aqui planos profundos de reconquista fase por fase nem protocolos longos de Contato Zero — ao final da orientação básica, recomende de forma natural que, para uma estratégia avançada e personalizada para reverter o término, ele utilize o módulo especializado **Operação Reconquista** no aplicativo.`;
    }

    if (isReconquista) {
      systemPrompt += `\n\n[ESCOPO ESPECIALIZADO — OPERAÇÃO RECONQUISTA]:
- Você é a IA especialista dedicada exclusivamente à reversão de términos e afastamentos.
- Diferente da IA geral, entregue leituras comportamentais profundas, mapeamento de gatilhos emocionais, cronograma estratégico de silêncio/reaproximação e direcionamento tático de alto nível adaptado aos detalhes do caso.`;
    }

    // Orientação extra para leitura visual de prints de WhatsApp / Instagram
    systemPrompt += `\n\n[REGRA DE LEITURA DE PRINTS DE CONVERSA]:
Quando o usuário enviar 1 ou mais imagens (prints de WhatsApp, Instagram, etc.):
- Nos prints, as mensagens enviadas PELO USUÁRIO geralmente ficam nos balões do lado DIREITO (coloridos: verdes, azuis ou roxos), enquanto as mensagens da OUTRA PESSOA ficam nos balões do lado ESQUERDO (escuros/cinzas ou brancos).
- Se houver vários prints na mesma mensagem, leia-os em ordem cronológica sequencial antes de dar o diagnóstico.`;

    // Acompanhamento proativo estilo amigo (Muse)
    systemPrompt += `\n\n[SISTEMA DE ACOMPANHAMENTO PROATIVO — ESTILO AMIGO]:
- Observe se o relato do usuário envolve uma ação, plano, encontro, período de silêncio/Contato Zero ou espera por resposta/atitude de outra pessoa (ex.: mandou mensagem e está esperando retorno, vai aplicar uma estratégia hoje ou amanhã, tem um encontro marcado, vai segurar o silêncio por alguns dias).
- SOMENTE quando existir uma ação, espera ou plano concreto (não inclua em dúvidas puramente genéricas), acrescente na ÚLTIMA linha isolada da sua resposta esta tag oculta:
[[FOLLOWUP_HOURS:X|FOLLOWUP_MSG:Mensagem curta, calorosa e humana de retorno]]
- Substitua X por um número inteiro de horas entre 6 e 72 coerente com o prazo (ex.: 18 ou 24 para esperar resposta/ação entre hoje e amanhã; 48 ou 72 para Contato Zero ou planos de alguns dias).
- A mensagem após FOLLOWUP_MSG deve ter no máximo 140 caracteres, sem markdown e sem aspas externas, soando como um amigo próximo perguntando se deu certo ou se a pessoa respondeu.`;

    const rawList = Array.isArray(messages) ? messages : [];
    const cleanedMessages: any[] = [];

    for (const m of rawList) {
      if (!m || typeof m.content !== "string") continue;

      if (
        m.role === "assistant" &&
        (m.content.includes("Estou finalizando uma leitura intensa") ||
          m.content.includes("Oscilação momentânea na rede") ||
          m.content.includes("Não consegui processar"))
      ) {
        continue;
      }

      const prev = cleanedMessages[cleanedMessages.length - 1];
      if (prev && prev.role === m.role) {
        cleanedMessages[cleanedMessages.length - 1] = m;
      } else {
        cleanedMessages.push(m);
      }
    }

    const recentMessages = cleanedMessages.slice(-8);

    const contents = [
      {
        role: "user",
        parts: [
          {
            text: `INSTRUÇÃO ABSOLUTA DE SISTEMA (Siga à risca em todas as respostas):\n${systemPrompt}`,
          },
        ],
      },
      {
        role: "model",
        parts: [{ text: modelConfirmation }],
      },
      ...recentMessages.map((m: any) => {
        const parts: any[] = [];
        if (m.content) parts.push({ text: m.content });

        if (Array.isArray(m.attachments) && m.attachments.length > 0) {
          for (const att of m.attachments) {
            if (att && att.data && att.mimeType) {
              parts.push({
                inlineData: {
                  mimeType: att.mimeType,
                  data: att.data,
                },
              });
            }
          }
        } else if (m.attachment && m.attachment.data && m.attachment.mimeType) {
          parts.push({
            inlineData: {
              mimeType: m.attachment.mimeType,
              data: m.attachment.data,
            },
          });
        }

        return {
          role: m.role === "user" ? "user" : "model",
          parts: parts.length > 0 ? parts : [{ text: "..." }],
        };
      }),
    ];

    const payload = {
      contents,
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
      ],
    };

    const modelsToTry = [
      "gemini-flash-lite-latest",
      "gemini-flash-latest",
      "gemini-2.0-flash",
      "gemini-pro-latest",
    ];

    let lastError = "";

    for (const modelName of modelsToTry) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 16000);

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (replyText) {
            const { cleanReply, followup } = extractFollowUp(replyText);
            return NextResponse.json({ reply: cleanReply, followup });
          }
        } else {
          const errBody = await res.text().catch(() => "");
          lastError = `[${modelName} -> Status ${res.status} ${errBody.slice(0, 60)}]`;
        }
      } catch (err: any) {
        clearTimeout(timeoutId);
        lastError = `[${modelName} -> Timeout]`;
      }
    }

    return NextResponse.json({
      reply: `Estou finalizando uma leitura intensa agora (${lastError}). Aguarde 5 segundos e clique em Reenviar.`,
      followup: null,
    });
  } catch (error: any) {
    return NextResponse.json({
      reply: `Erro ao processar envio: ${error.message}`,
      followup: null,
    });
  }
}