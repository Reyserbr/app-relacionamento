"use client";

import { useState, useEffect } from "react";
import {
  ChatTheme,
  DisguiseAvatar,
  formatBubbleTime,
} from "@/components/ChatDisguise";

interface AttachmentItem {
  name: string;
  mimeType: string;
  previewUrl: string;
}

interface AssistantMessageCardProps {
  messageId: string;
  content: string;
  agent: "lilith" | "reconquista" | "mistico";
  isNew?: boolean;
  copiedId: string | null;
  onCopy: (id: string, text: string) => void;
  attachment?: AttachmentItem;
  attachments?: AttachmentItem[];
  chatTheme?: ChatTheme;
}

const REPORT_REASONS = [
  "Conteúdo ofensivo ou inadequado",
  "Conselho prejudicial ou inseguro",
  "Resposta sem sentido ou incorreta",
  "Outro motivo",
];

export default function AssistantMessageCard({
  messageId,
  content,
  agent,
  isNew = false,
  copiedId,
  onCopy,
  attachment,
  attachments,
  chatTheme = "default",
}: AssistantMessageCardProps) {
  const [displayedText, setDisplayedText] = useState(isNew ? "" : content);
  const [isTyping, setIsTyping] = useState(isNew);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);
  const [feedbackSentMsg, setFeedbackSentMsg] = useState("");
  const [reported, setReported] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [selectedReason, setSelectedReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`lilith_fb_${messageId}`);
      if (saved === "up" || saved === "down") setFeedback(saved);
      if (localStorage.getItem(`lilith_rep_${messageId}`) === "true") {
        setReported(true);
      }
    } catch (_) {}
  }, [messageId]);

  useEffect(() => {
    if (!isNew) {
      setDisplayedText(content);
      setIsTyping(false);
      return;
    }

    let currentIndex = 0;
    const totalLength = content.length;
    setIsTyping(true);

    const interval = setInterval(() => {
      currentIndex += 5;
      if (currentIndex >= totalLength) {
        setDisplayedText(content);
        setIsTyping(false);
        clearInterval(interval);
      } else {
        setDisplayedText(content.slice(0, currentIndex));
      }
    }, 18);

    return () => clearInterval(interval);
  }, [content, isNew]);

  const handleFeedback = async (vote: "up" | "down") => {
    if (feedback === vote) return;
    setFeedback(vote);
    try {
      localStorage.setItem(`lilith_fb_${messageId}`, vote);
    } catch (_) {}

    setFeedbackSentMsg(
      vote === "up" ? "Obrigado pelo feedback!" : "Registrado para calibrar a IA."
    );
    setTimeout(() => setFeedbackSentMsg(""), 3000);

    try {
      await fetch("/api/affiliate/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vote,
          agent,
          snippet: content.slice(0, 140),
        }),
      });
    } catch (_) {}
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingReport) return;
    setSubmittingReport(true);

    try {
      const detailTag = reportDetails.trim() ? ` (${reportDetails.trim()})` : "";
      const reportSnippet = `[DENÚNCIA: ${selectedReason}${detailTag}] ${content.slice(0, 90)}`;

      await fetch("/api/affiliate/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vote: "down",
          agent,
          snippet: reportSnippet.slice(0, 140),
        }),
      });
    } catch (_) {}

    try {
      localStorage.setItem(`lilith_rep_${messageId}`, "true");
    } catch (_) {}

    setReported(true);
    setSubmittingReport(false);
    setShowReportModal(false);
    setReportDetails("");
    setFeedbackSentMsg("Denúncia enviada para análise. Obrigado.");
    setTimeout(() => setFeedbackSentMsg(""), 4000);
  };

  const isPurple = agent === "mistico";
  const isDisguised = chatTheme !== "default";

  const agentBadge =
    agent === "reconquista"
      ? "RECONQUISTE • PROTOCOLO DE REVERSÃO"
      : agent === "mistico"
      ? "ORÁCULO • REVELAÇÃO ASTRAL"
      : "LILITH • CONSULTORIA AMOROSA";

  const renderFormattedContent = (raw: string) => {
    const cleanText = raw
      .replace(/^#{1,4}\s*/gm, "")
      .replace(/^\s*---+\s*$/gm, "");
    const paragraphs = cleanText.split(/\n\n+/);

    const parseInline = (line: string) => {
      const tokens = line.split(/(\*\*.*?\*\*|\*[^*\n]+?\*)/g);
      return tokens.map((token, index) => {
        if (token.startsWith("**") && token.endsWith("**")) {
          return (
            <strong
              key={index}
              className={`font-semibold ${
                isDisguised
                  ? "text-white"
                  : isPurple
                  ? "text-purple-950 dark:text-purple-200"
                  : "text-rose-950 dark:text-rose-200"
              }`}
            >
              {token.slice(2, -2)}
            </strong>
          );
        }
        if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
          return (
            <em
              key={index}
              className={`italic font-medium ${
                isDisguised
                  ? "text-stone-200"
                  : "text-stone-700 dark:text-stone-300"
              }`}
            >
              {token.slice(1, -1)}
            </em>
          );
        }
        return token;
      });
    };

    return paragraphs.map((para, pIdx) => {
      const trimmed = para.trim();
      if (!trimmed) return null;

      if (isDisguised) {
        const cleanPlain = trimmed.replace(/^>\s*/gm, "");
        return (
          <p key={pIdx} className="whitespace-pre-wrap leading-relaxed">
            {parseInline(cleanPlain)}
          </p>
        );
      }

      if (trimmed.startsWith(">")) {
        const cleanQuote = trimmed.replace(/^>\s*/gm, "");
        return (
          <div
            key={pIdx}
            className={`my-2 p-4 rounded-2xl border-l-4 ${
              isPurple
                ? "bg-purple-500/10 border-l-purple-400 text-purple-950 dark:text-purple-100"
                : "bg-rose-500/10 border-l-rose-400 text-rose-950 dark:text-rose-100"
            } font-medium text-sm sm:text-[15px] leading-relaxed shadow-sm`}
          >
            {parseInline(cleanQuote)}
          </div>
        );
      }

      const isSectionHeader =
        /^\*\*([123]\.|LEITURA|A VIRADA|O PRÓXIMO|SINASTRIA|TENDÊNCIA|O PONTO|O CRONOGRAMA|O PLANO)/i.test(
          trimmed
        );

      const isVipCallout =
        /Desbloqueie o (meu Plano|Protocolo|Acesso) Premium/i.test(trimmed) ||
        /roteiro completo/i.test(trimmed);

      if (isVipCallout) {
        return (
          <div
            key={pIdx}
            className={`mt-4 p-4 rounded-2xl border ${
              isPurple
                ? "bg-purple-500/10 border-purple-400/30 text-purple-950 dark:text-purple-100"
                : "bg-rose-500/10 border-rose-400/30 text-rose-950 dark:text-rose-100"
            } text-sm sm:text-[15px] leading-relaxed shadow-sm`}
          >
            {parseInline(trimmed)}
          </div>
        );
      }

      if (isSectionHeader) {
        return (
          <div
            key={pIdx}
            className={`pt-2 first:pt-0 border-l-2 pl-3.5 ${
              isPurple ? "border-purple-500/50" : "border-rose-500/50"
            }`}
          >
            <p className="whitespace-pre-wrap leading-relaxed">
              {parseInline(trimmed)}
            </p>
          </div>
        );
      }

      return (
        <p key={pIdx} className="whitespace-pre-wrap leading-relaxed">
          {parseInline(trimmed)}
        </p>
      );
    });
  };

  const allAttachments =
    Array.isArray(attachments) && attachments.length > 0
      ? attachments
      : attachment
      ? [attachment]
      : [];

  const reportModal = showReportModal && (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#1c0d15] border border-stone-200 dark:border-rose-300/20 rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-base font-serif font-bold text-stone-900 dark:text-white">
              Denunciar resposta da IA
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Ajude-nos a manter o aplicativo seguro sinalizando conteúdos inadequados.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowReportModal(false)}
            className="w-7 h-7 rounded-full bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 text-xs font-bold flex items-center justify-center shrink-0"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleReportSubmit} className="space-y-3 text-xs">
          <div className="space-y-1.5">
            {REPORT_REASONS.map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => setSelectedReason(reason)}
                className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all font-medium ${
                  selectedReason === reason
                    ? "bg-rose-600/15 border-rose-500 text-rose-800 dark:text-rose-200"
                    : "bg-stone-50 dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-700 dark:text-stone-300"
                }`}
              >
                {reason}
              </button>
            ))}
          </div>

          <textarea
            rows={2}
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="Detalhes adicionais (opcional)..."
            className="w-full rounded-xl px-3 py-2 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100 text-xs"
          />

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowReportModal(false)}
              className="flex-1 py-2.5 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-300 font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submittingReport}
              className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold shadow disabled:opacity-50"
            >
              {submittingReport ? "Enviando..." : "Enviar Denúncia"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // TEMPLATE DISCRETO: WHATSAPP
  if (chatTheme === "whatsapp") {
    return (
      <div className="w-full flex flex-col items-start">
        <div className="max-w-[88%] sm:max-w-[78%] rounded-xl rounded-tl-none bg-[#202c33] text-[#e9edef] px-3.5 py-2.5 shadow-sm">
          {allAttachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {allAttachments.map((att, idx) => (
                <div key={idx} className="rounded-lg overflow-hidden bg-black/20 p-1 max-w-xs">
                  {att.mimeType.startsWith("image/") && (
                    <img src={att.previewUrl} alt="Anexo" className="max-h-60 rounded object-contain" />
                  )}
                  {att.mimeType.startsWith("audio/") && (
                    <audio controls src={att.previewUrl} className="w-full" />
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5 text-[14px] leading-relaxed">
            {renderFormattedContent(displayedText)}
            {isTyping && (
              <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#00a884] animate-pulse" />
            )}
          </div>

          <div className="flex items-center justify-between gap-3 mt-1.5">
            {isTyping ? (
              <button
                type="button"
                onClick={() => {
                  setDisplayedText(content);
                  setIsTyping(false);
                }}
                className="text-[10px] text-[#8696a0] hover:text-white underline"
              >
                ver tudo
              </button>
            ) : (
              <span />
            )}
            <span className="text-[10px] text-[#8696a0]">
              {formatBubbleTime(messageId)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-1 px-1 text-[10px] text-[#8696a0]">
          <button
            type="button"
            onClick={() => onCopy(messageId, content)}
            className="hover:text-[#e9edef] transition-colors"
          >
            {copiedId === messageId ? "Copiado" : "Copiar"}
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => handleFeedback("up")}
            className={feedback === "up" ? "text-[#00a884] font-semibold" : "hover:text-[#e9edef]"}
          >
            Útil
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => handleFeedback("down")}
            className={feedback === "down" ? "text-amber-400 font-semibold" : "hover:text-[#e9edef]"}
          >
            Ajustar
          </button>
          <span>•</span>
          <button
            type="button"
            disabled={reported}
            onClick={() => {
              if (!reported) setShowReportModal(true);
            }}
            className={reported ? "text-amber-400" : "hover:text-amber-400"}
          >
            {reported ? "Reportado" : "Reportar"}
          </button>
          {feedbackSentMsg && (
            <span className="text-[#00a884] ml-1">{feedbackSentMsg}</span>
          )}
        </div>

        {reportModal}
      </div>
    );
  }

  // TEMPLATE DISCRETO: INSTAGRAM DIRECT
  if (chatTheme === "instagram") {
    return (
      <div className="w-full flex flex-col items-start">
        <div className="flex items-end gap-2 max-w-[90%] sm:max-w-[78%]">
          <DisguiseAvatar theme="instagram" size="sm" />
          <div className="rounded-3xl rounded-bl-md bg-[#262626] text-[#f5f5f5] px-4 py-2.5">
            {allAttachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {allAttachments.map((att, idx) => (
                  <div key={idx} className="rounded-2xl overflow-hidden bg-black/30 p-1 max-w-xs">
                    {att.mimeType.startsWith("image/") && (
                      <img src={att.previewUrl} alt="Anexo" className="max-h-60 rounded-xl object-contain" />
                    )}
                    {att.mimeType.startsWith("audio/") && (
                      <audio controls src={att.previewUrl} className="w-full" />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2.5 text-[14px] leading-relaxed">
              {renderFormattedContent(displayedText)}
              {isTyping && (
                <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#8b5cf6] animate-pulse" />
              )}
            </div>

            {isTyping && (
              <button
                type="button"
                onClick={() => {
                  setDisplayedText(content);
                  setIsTyping(false);
                }}
                className="mt-1.5 text-[10px] text-[#a8a8a8] hover:text-white underline"
              >
                mostrar tudo
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-1 pl-8 text-[10px] text-[#737373]">
          <button
            type="button"
            onClick={() => onCopy(messageId, content)}
            className="hover:text-stone-200 transition-colors"
          >
            {copiedId === messageId ? "Copiado" : "Copiar"}
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => handleFeedback("up")}
            className={feedback === "up" ? "text-[#3797f0] font-semibold" : "hover:text-stone-200"}
          >
            Curtir
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => handleFeedback("down")}
            className={feedback === "down" ? "text-amber-400 font-semibold" : "hover:text-stone-200"}
          >
            Ajustar
          </button>
          <span>•</span>
          <button
            type="button"
            disabled={reported}
            onClick={() => {
              if (!reported) setShowReportModal(true);
            }}
            className={reported ? "text-amber-400" : "hover:text-amber-400"}
          >
            {reported ? "Reportado" : "Reportar"}
          </button>
          {feedbackSentMsg && (
            <span className="text-[#3797f0] ml-1">{feedbackSentMsg}</span>
          )}
        </div>

        {reportModal}
      </div>
    );
  }

  // TEMPLATE PADRÃO LILITHLOVE
  return (
    <div className="w-full flex items-start gap-3 sm:gap-4 py-2">
      <div
        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-sm border ${
          isPurple
            ? "bg-gradient-to-tr from-[#321942] to-[#4c1d6e] border-purple-400/30 text-purple-200"
            : "bg-gradient-to-tr from-[#381826] to-[#6b1630] border-rose-400/30 text-rose-200"
        }`}
      >
        <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z"
          />
        </svg>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${
              isPurple ? "text-purple-700 dark:text-purple-400" : "text-rose-700 dark:text-rose-400"
            }`}
          >
            <span>✦</span> {agentBadge}
          </span>

          {isTyping && (
            <button
              type="button"
              onClick={() => {
                setDisplayedText(content);
                setIsTyping(false);
              }}
              className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-200/70 dark:bg-white/10 text-stone-600 dark:text-stone-300 hover:opacity-80 transition-opacity"
            >
              Mostrar tudo
            </button>
          )}
        </div>

        {allAttachments.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {allAttachments.map((att, idx) => (
              <div key={idx} className="rounded-xl overflow-hidden bg-black/10 p-1 max-w-xs">
                {att.mimeType.startsWith("image/") && (
                  <img src={att.previewUrl} alt="Anexo" className="max-h-60 rounded-lg object-contain" />
                )}
                {att.mimeType.startsWith("audio/") && (
                  <audio controls src={att.previewUrl} className="w-full" />
                )}
              </div>
            ))}
          </div>
        )}

        <div className="space-y-3.5 text-stone-800 dark:text-stone-100 text-sm sm:text-[15.5px] leading-relaxed">
          {renderFormattedContent(displayedText)}
          {isTyping && (
            <span
              className={`inline-block w-2 h-4 ml-1 align-middle animate-pulse ${
                isPurple ? "bg-purple-400" : "bg-rose-400"
              }`}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-3 pt-2 border-t border-stone-200/50 dark:border-white/[0.06] text-[11px] text-stone-400 dark:text-stone-500">
          <button
            type="button"
            onClick={() => onCopy(messageId, content)}
            className="px-2 py-1 rounded-lg hover:bg-stone-200/50 dark:hover:bg-white/5 hover:text-stone-700 dark:hover:text-stone-200 transition-colors flex items-center gap-1.5"
            title="Copiar resposta"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
            <span>{copiedId === messageId ? "Copiado" : "Copiar"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleFeedback("up")}
            className={`p-1.5 rounded-lg transition-all flex items-center gap-1 ${
              feedback === "up"
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-semibold"
                : "hover:bg-stone-200/50 dark:hover:bg-white/5 hover:text-stone-700 dark:hover:text-stone-200"
            }`}
            title="Resposta útil e certeira"
          >
            <svg className="w-3.5 h-3.5" fill={feedback === "up" ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => handleFeedback("down")}
            className={`p-1.5 rounded-lg transition-all flex items-center gap-1 ${
              feedback === "down"
                ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 font-semibold"
                : "hover:bg-stone-200/50 dark:hover:bg-white/5 hover:text-stone-700 dark:hover:text-stone-200"
            }`}
            title="Resposta genérica ou pouco útil"
          >
            <svg className="w-3.5 h-3.5" fill={feedback === "down" ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.096c.5 0 .905-.405.905-.904 0-.715.211-1.413.608-2.008L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!reported) setShowReportModal(true);
            }}
            disabled={reported}
            className={`px-2 py-1 rounded-lg transition-colors flex items-center gap-1 ${
              reported
                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 font-semibold cursor-default"
                : "hover:bg-stone-200/50 dark:hover:bg-white/5 hover:text-amber-600 dark:hover:text-amber-400"
            }`}
            title="Denunciar resposta inadequada da IA"
          >
            <svg className="w-3.5 h-3.5" fill={reported ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 3v18m0-13.5l9-2.25 9 2.25v9l-9-2.25-9 2.25"
              />
            </svg>
            <span>{reported ? "Denunciada" : "Denunciar"}</span>
          </button>

          {feedbackSentMsg && (
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium animate-pulse">
              {feedbackSentMsg}
            </span>
          )}
        </div>
      </div>

      {reportModal}
    </div>
  );
}