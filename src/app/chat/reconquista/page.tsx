"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import RewardedAdModal from "@/components/RewardedAdModal";
import AssistantMessageCard from "@/components/AssistantMessageCard";
import AdBanner from "@/components/AdBanner";
import { showPostFormInterstitialOnce } from "@/lib/admob";
import {
  ensureNotificationPermission,
  notifyReplyReadyIfBackground,
  scheduleSmartFollowUp,
  consumeDueFollowUps,
  clearFollowUpsForSession,
} from "@/lib/notifications";
import {
  useChatTheme,
  ChatThemeButton,
  ChatThemePreviewBar,
  ChatThemePickerModal,
  DisguiseAvatar,
  DisguiseEmptyPreview,
  formatBubbleTime,
} from "@/components/ChatDisguise";

interface Attachment {
  name: string;
  mimeType: string;
  data: string;
  previewUrl: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachment?: Attachment;
  attachments?: Attachment[];
  isProactive?: boolean;
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: Message[];
  bonusLimit?: number;
}

const STORAGE_KEY = "lilithlove_reconquista_v1";
const CLOUD_KEY = "reconquista";
const CHECKOUT_URL = "/planos";

const cleanDisplayTitle = (rawTitle: string) =>
  (rawTitle || "Caso de Reconquista").replace(/^[^\wÀ-ÿ]+/, "").trim() || "Caso de Reconquista";

const filterNonEmptySessions = (list: ChatSession[]) =>
  (Array.isArray(list) ? list : []).filter(
    (s) => Array.isArray(s.messages) && s.messages.length > 0
  );

export default function ReconquistaChat() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [bonusLimit, setBonusLimit] = useState<number>(0);
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showPaywallModal, setShowPaywallModal] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const [showQuestionnaire, setShowQuestionnaire] = useState(false);
  const [quiz, setQuiz] = useState({
    duracao: "",
    trabalho: "",
    idadesGeneros: "",
    convivio: "",
    historico: "",
    motivoQuemTerminou: "",
    tempoSemFalar: "",
    houveMensagens: "",
    redesSociais: "",
    ultimaConversa: "",
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const messagesRef = useRef<Message[]>(messages);
  const activeSessionIdRef = useRef<string>(activeSessionId);
  const bonusLimitRef = useRef<number>(bonusLimit);
  messagesRef.current = messages;
  activeSessionIdRef.current = activeSessionId;
  bonusLimitRef.current = bonusLimit;

  const {
    activeTheme,
    previewTheme,
    effectiveTheme,
    disguiseName,
    safeDisguiseName,
    updateDisguiseName,
    showThemePicker,
    setShowThemePicker,
    showThemeAdModal,
    setShowThemeAdModal,
    selectThemeOption,
    cancelPreview,
    confirmPreview,
    completeThemeAdReward,
  } = useChatTheme(isPremium);

  const isWhatsApp = effectiveTheme === "whatsapp";
  const isInstagram = effectiveTheme === "instagram";
  const isDisguised = effectiveTheme !== "default";

  const BASE_FREE_LIMIT = 1;
  const AD_BONUS_STEP = 1;
  const MAX_TOTAL_FREE_REQUESTS = 10;

  const totalAllowed = Math.min(MAX_TOTAL_FREE_REQUESTS, BASE_FREE_LIMIT + bonusLimit);
  const assistantRepliesCount = messages.filter(
    (m) => m.role === "assistant" && !m.isProactive
  ).length;
  const isLimitReached = !isPremium && assistantRepliesCount >= totalAllowed;
  const canUnlockMoreWithAds = totalAllowed < MAX_TOTAL_FREE_REQUESTS;

  const syncToCloud = (nextSessions: ChatSession[]) => {
    fetch("/api/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: CLOUD_KEY, sessions: nextSessions }),
    }).catch(() => {});
  };

  const saveToHistory = (
    updatedMsgs: Message[],
    newBonus = bonusLimit,
    overrideSessionId?: string
  ) => {
    if (!updatedMsgs || updatedMsgs.length === 0) return;

    const targetId = overrideSessionId || activeSessionId || Date.now().toString();
    if (!activeSessionId) setActiveSessionId(targetId);

    setSessions((prev) => {
      const firstUserMsg = updatedMsgs.find((m) => m.role === "user")?.content || "Caso de Reconquista";
      const cleanTitle =
        firstUserMsg
          .replace(/^[^\wÀ-ÿ]+/, "")
          .replace(/^DIAGNÓSTICO:\s*/i, "")
          .slice(0, 34) + (firstUserMsg.length > 34 ? "..." : "");

      const lightMessages = updatedMsgs.map((m) =>
        m.attachment || m.attachments
          ? { ...m, attachment: undefined, attachments: undefined }
          : m
      );

      const updatedSession: ChatSession = {
        id: targetId,
        title: cleanTitle,
        updatedAt: new Date().toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        }),
        messages: lightMessages,
        bonusLimit: newBonus,
      };

      const validPrev = filterNonEmptySessions(prev);
      const exists = validPrev.some((s) => s.id === targetId);
      const nextSessions = exists
        ? validPrev.map((s) => (s.id === targetId ? updatedSession : s))
        : [updatedSession, ...validPrev];

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSessions));
      } catch (_) {}

      syncToCloud(nextSessions);
      return nextSessions;
    });
  };

  const injectDueFollowUps = (
    targetSessionId: string,
    baseMsgs: Message[],
    baseBonus: number
  ) => {
    if (!targetSessionId || baseMsgs.length === 0) return;
    const dueMessages = consumeDueFollowUps("reconquista", targetSessionId);
    if (dueMessages.length === 0) return;

    const proactiveMsgs: Message[] = dueMessages.map((text, idx) => ({
      id: (Date.now() + idx + 10).toString(),
      role: "assistant",
      content: text,
      isProactive: true,
    }));

    const nextMsgs = [...baseMsgs, ...proactiveMsgs];
    setMessages(nextMsgs);
    setStreamingMsgId(proactiveMsgs[proactiveMsgs.length - 1].id);
    saveToHistory(nextMsgs, baseBonus, targetSessionId);
  };

  useEffect(() => {
    let localSessions: ChatSession[] = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) localSessions = filterNonEmptySessions(JSON.parse(raw));
    } catch (_) {}

    setSessions(localSessions);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localSessions));
    } catch (_) {}

    const params = new URLSearchParams(window.location.search);
    const sessionParam = params.get("session")?.trim() || "";
    const matchedLocal = sessionParam
      ? localSessions.find((s) => s.id === sessionParam)
      : null;

    if (matchedLocal) {
      setActiveSessionId(matchedLocal.id);
      setMessages(matchedLocal.messages);
      setBonusLimit(matchedLocal.bonusLimit || 0);
      setShowQuestionnaire(false);
      window.history.replaceState(null, "", "/chat/reconquista");
    } else if (localSessions.length > 0) {
      setActiveSessionId(localSessions[0].id);
      setMessages(localSessions[0].messages);
      setBonusLimit(localSessions[0].bonusLimit || 0);
      setShowQuestionnaire(false);
    } else {
      startDraftSession(true);
    }

    fetch(`/api/history?key=${CLOUD_KEY}`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.sessions)) {
          const cleanCloud = filterNonEmptySessions(d.sessions);
          const matchedCloud = sessionParam
            ? cleanCloud.find((s) => s.id === sessionParam)
            : null;

          if (matchedCloud) {
            setSessions(cleanCloud);
            setActiveSessionId(matchedCloud.id);
            setMessages(matchedCloud.messages || []);
            setBonusLimit(matchedCloud.bonusLimit || 0);
            setShowQuestionnaire(false);
            window.history.replaceState(null, "", "/chat/reconquista");
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanCloud));
            } catch (_) {}
            return;
          }

          if (cleanCloud.length > 0 && cleanCloud.length >= localSessions.length) {
            setSessions(cleanCloud);
            setActiveSessionId(cleanCloud[0].id);
            setMessages(cleanCloud[0].messages || []);
            setBonusLimit(cleanCloud[0].bonusLimit || 0);
            setShowQuestionnaire(false);
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanCloud));
            } catch (_) {}
          }
        }
      })
      .catch(() => {});

    if (localStorage.getItem("lilith_vip_test") === "true") {
      setIsPremium(true);
    }
    fetch("/api/status")
      .then((r) => r.json())
      .then((d) => {
        if (d.isPremium) setIsPremium(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!activeSessionId) return;
    injectDueFollowUps(
      activeSessionId,
      messagesRef.current,
      bonusLimitRef.current
    );

    const handleResume = () => {
      if (document.visibilityState === "visible" && activeSessionIdRef.current) {
        injectDueFollowUps(
          activeSessionIdRef.current,
          messagesRef.current,
          bonusLimitRef.current
        );
      }
    };

    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("focus", handleResume);
    return () => {
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", handleResume);
    };
  }, [activeSessionId]);

  const startDraftSession = (openQuiz = true) => {
    const newId = Date.now().toString();
    setActiveSessionId(newId);
    setMessages([]);
    setBonusLimit(0);
    setStreamingMsgId(null);
    setIsSidebarOpen(false);
    if (openQuiz) setShowQuestionnaire(true);
  };

  const selectSession = (session: ChatSession) => {
    setActiveSessionId(session.id);
    setMessages(session.messages);
    setBonusLimit(session.bonusLimit || 0);
    setStreamingMsgId(null);
    setIsSidebarOpen(false);
    setShowQuestionnaire(false);
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    clearFollowUpsForSession("reconquista", id);
    const filtered = sessions.filter((s) => s.id !== id);
    setSessions(filtered);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    } catch (_) {}
    syncToCloud(filtered);

    if (activeSessionId === id) {
      if (filtered.length > 0) {
        selectSession(filtered[0]);
      } else {
        startDraftSession(false);
      }
    }
  };

  const handleUnlockAdBonus = () => {
    if (!canUnlockMoreWithAds) return;
    const maxBonus = MAX_TOTAL_FREE_REQUESTS - BASE_FREE_LIMIT;
    const nextBonus = Math.min(maxBonus, bonusLimit + AD_BONUS_STEP);
    setBonusLimit(nextBonus);
    saveToHistory(messages, nextBonus);
    setShowPaywallModal(false);
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const processFile = (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      alert("O arquivo é muito grande! Envie arquivos de até 10MB.");
      return;
    }

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const MAX_DIM = 1280;
          let w = img.width;
          let h = img.height;
          if (w > MAX_DIM || h > MAX_DIM) {
            if (w > h) {
              h = Math.round((h * MAX_DIM) / w);
              w = MAX_DIM;
            } else {
              w = Math.round((w * MAX_DIM) / h);
              h = MAX_DIM;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.84);
            const base64Data = compressedDataUrl.split(",")[1];
            setAttachments((prev) =>
              prev.length >= 5
                ? prev
                : [
                    ...prev,
                    {
                      name: file.name || `print-${Date.now()}.jpg`,
                      mimeType: "image/jpeg",
                      data: base64Data,
                      previewUrl: compressedDataUrl,
                    },
                  ]
            );
          }
        };
        img.src = ev.target?.result as string;
      };
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64Data = result.split(",")[1];
      setAttachments((prev) =>
        prev.length >= 5
          ? prev
          : [
              ...prev,
              {
                name: file.name || `anexo-${Date.now()}`,
                mimeType: file.type || "audio/webm",
                data: base64Data,
                previewUrl: result,
              },
            ]
      );
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    Array.from(fileList).forEach((f) => processFile(f));
    e.target.value = "";
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    let foundMedia = false;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/") || items[i].type.startsWith("audio/")) {
        const file = items[i].getAsFile();
        if (file) {
          foundMedia = true;
          processFile(file);
        }
      }
    }
    if (foundMedia) {
      e.preventDefault();
    }
  };

  const removeAttachment = (indexToRemove: number) => {
    setAttachments((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const mimeType = recorder.mimeType || "audio/webm";
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const file = new File([audioBlob], `desabafo-voz.webm`, { type: mimeType });
        processFile(file);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      alert("Permita o acesso ao microfone no navegador para gravar seu desabafo em áudio.");
    }
  };

  const copyMessage = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatText = (text: string) => {
    const cleanText = text.replace(/^#{1,4}\s*/gm, "");
    const tokens = cleanText.split(/(\*\*.*?\*\*|\*[^*\n]+?\*)/g);
    return tokens.map((token, index) => {
      if (token.startsWith("**") && token.endsWith("**")) {
        return (
          <strong
            key={index}
            className={
              isDisguised
                ? "font-semibold text-white"
                : "font-semibold text-rose-950 dark:text-rose-300"
            }
          >
            {token.slice(2, -2)}
          </strong>
        );
      }
      if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
        return (
          <em
            key={index}
            className={
              isDisguised
                ? "italic text-white/90 font-medium"
                : "italic text-stone-700 dark:text-stone-300 font-medium"
            }
          >
            {token.slice(1, -1)}
          </em>
        );
      }
      return token;
    });
  };

  const sendRawMessage = async (textToSend: string, attachListToSend: Attachment[] = []) => {
    if (isLimitReached) {
      setShowPaywallModal(true);
      return;
    }
    if ((!textToSend.trim() && attachListToSend.length === 0) || isLoading) return;

    const currentSessionId = activeSessionId || Date.now().toString();
    ensureNotificationPermission();
    clearFollowUpsForSession("reconquista", currentSessionId);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content:
        textToSend.trim() ||
        (attachListToSend.length > 1
          ? `Analise estas ${attachListToSend.length} prints em sequência.`
          : "Analise este arquivo/áudio do meu término."),
      attachment: attachListToSend[0] || undefined,
      attachments: attachListToSend.length > 0 ? attachListToSend : undefined,
    };

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    saveToHistory(updatedMessages, bonusLimit, currentSessionId);
    setInput("");
    setAttachments([]);
    setIsLoading(true);

    try {
      const res = await fetch("/api/chatgpt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages, agent: "reconquista", isPremium }),
      });

      const data = await res.json();
      const replyContent = data.reply || "Não consegui processar a resposta.";
      const newReplyId = (Date.now() + 1).toString();
      setStreamingMsgId(newReplyId);

      const withReply: Message[] = [
        ...updatedMessages,
        {
          id: newReplyId,
          role: "assistant",
          content: replyContent,
        },
      ];
      setMessages(withReply);
      saveToHistory(withReply, bonusLimit, currentSessionId);

      notifyReplyReadyIfBackground("reconquista", currentSessionId, replyContent);

      if (data.followup?.message && data.followup?.delayHours) {
        scheduleSmartFollowUp({
          agent: "reconquista",
          sessionId: currentSessionId,
          delayHours: data.followup.delayHours,
          message: data.followup.message,
        });
      }
    } catch (err) {
      const withError: Message[] = [
        ...updatedMessages,
        {
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: "Oscilação momentânea na rede. Use o botão abaixo da sua mensagem para reenviar.",
        },
      ];
      setMessages(withError);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await sendRawMessage(input, attachments);
  };

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const partes: string[] = [];
    if (quiz.duracao) partes.push(`• Tempo de relação: ${quiz.duracao}`);
    if (quiz.idadesGeneros) partes.push(`• Idade e Gênero do casal: ${quiz.idadesGeneros}`);
    if (quiz.trabalho) partes.push(`• Rotina de trabalho: ${quiz.trabalho}`);
    if (quiz.convivio) partes.push(`• Como era o convívio e discussões: ${quiz.convivio}`);
    if (quiz.historico) partes.push(`• Outros términos ou traições: ${quiz.historico}`);
    if (quiz.motivoQuemTerminou) partes.push(`• Motivo do término e quem terminou: ${quiz.motivoQuemTerminou}`);
    if (quiz.tempoSemFalar) partes.push(`• Tempo sem conversar: ${quiz.tempoSemFalar}`);
    if (quiz.houveMensagens) partes.push(`• Tentativas de contato após término: ${quiz.houveMensagens}`);
    if (quiz.redesSociais) partes.push(`• Redes sociais e Stories: ${quiz.redesSociais}`);
    if (quiz.ultimaConversa) partes.push(`• Último registro de conversa: ${quiz.ultimaConversa}`);

    setShowQuestionnaire(false);

    if (partes.length === 0 && attachments.length === 0) return;

    if (!isPremium) {
      showPostFormInterstitialOnce();
    }

    const resumo = `DIAGNÓSTICO DO MEU CASO DE RECONQUISTA:\n${partes.join("\n")}\n\nAnalise meu cenário com precisão e me diga qual é o diagnóstico e a estratégia ideal.`;
    await sendRawMessage(resumo, attachments);
  };

  const shellBgClass = isWhatsApp
    ? "bg-[#0b141a]"
    : isInstagram
    ? "bg-black"
    : "bg-[#faf7f5] dark:bg-[#1a0b12]";

  const sidebarThemeClass = isWhatsApp
    ? "bg-[#111b21] border-[#222d34]"
    : isInstagram
    ? "bg-[#0a0a0a] border-white/10"
    : "bg-white dark:bg-[#14080e] border-stone-200/80 dark:border-rose-300/10";

  const chatAreaThemeClass = isWhatsApp
    ? "bg-[#0b141a]"
    : isInstagram
    ? "bg-black"
    : "bg-[#faf7f5] dark:bg-gradient-to-b dark:from-[#1f0d16] dark:via-[#1a0b12] dark:to-[#14080e]";

  const headerThemeClass = isWhatsApp
    ? "bg-[#202c33] border-[#2a3942]"
    : isInstagram
    ? "bg-black border-white/10"
    : "bg-white/90 dark:bg-[#1a0b12]/90 backdrop-blur-md border-stone-200/60 dark:border-rose-300/10";

  const mainBgStyle = isWhatsApp
    ? {
        backgroundImage:
          "radial-gradient(rgba(255,255,255,0.035) 1px, transparent 1px)",
        backgroundSize: "18px 18px",
      }
    : undefined;

  return (
    <div
      className={`fixed inset-0 flex h-[100dvh] w-full font-sans overflow-hidden transition-colors ${shellBgClass}`}
    >
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-30 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR RETRÁTIL */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 border-r flex flex-col transition-all duration-200 ${sidebarThemeClass} ${
          isSidebarOpen ? "translate-x-0 w-[82%] max-w-[300px]" : "-translate-x-full lg:translate-x-0"
        } ${isDesktopCollapsed ? "lg:w-[68px]" : "lg:w-72"}`}
      >
        <div className="h-14 px-3.5 border-b border-stone-100 dark:border-white/10 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) {
                setIsSidebarOpen(false);
              } else {
                setIsDesktopCollapsed(!isDesktopCollapsed);
              }
            }}
            className="w-9 h-9 rounded-full hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center text-stone-600 dark:text-stone-300 transition-colors"
            title="Alternar menu"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          </button>

          <Link
            href="/"
            className={`font-serif font-bold text-stone-800 dark:text-stone-100 text-base truncate hover:text-rose-400 transition-colors ${
              isDesktopCollapsed ? "lg:hidden" : ""
            }`}
          >
            {isDisguised ? "Conversas" : "LilithLove"}
          </Link>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="lg:hidden w-8 h-8 rounded-full hover:bg-stone-100 dark:hover:bg-white/10 flex items-center justify-center text-stone-500 dark:text-stone-400"
          >
            ✕
          </button>
        </div>

        <div className="p-2.5 space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => startDraftSession(true)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm ${
              isWhatsApp
                ? "bg-[#00a884] hover:bg-[#029676] text-[#0b141a]"
                : isInstagram
                ? "bg-[#262626] hover:bg-[#333333] text-white"
                : "bg-[#381826] hover:bg-[#4a2033] text-rose-100"
            } ${isDesktopCollapsed ? "lg:justify-center lg:px-0" : ""}`}
            title="Novo Caso de Reconquista"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            <span className={isDesktopCollapsed ? "lg:hidden" : ""}>
              {isDisguised ? "Nova Conversa" : "Novo Caso"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsSidebarOpen(false);
              setShowQuestionnaire(true);
            }}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${
              isDesktopCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
            title="Abrir Ficha do Caso"
          >
            <svg className="w-4 h-4 text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
            </svg>
            <span className={isDesktopCollapsed ? "lg:hidden" : ""}>Ficha de Diagnóstico</span>
          </button>

          <Link
            href="/chat/lilith"
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${
              isDesktopCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
            title="Análises de Conversa"
          >
            <svg className="w-4 h-4 text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
            </svg>
            <span className={isDesktopCollapsed ? "lg:hidden" : ""}>Análises de Conversa</span>
          </Link>

          <Link
            href="/chat/mistico"
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${
              isDesktopCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
            title="Oráculo Astral"
          >
            <svg className="w-4 h-4 text-purple-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
            </svg>
            <span className={isDesktopCollapsed ? "lg:hidden" : ""}>Oráculo Astral</span>
          </Link>
        </div>

        {/* HISTÓRICO PADRONIZADO */}
        <div
          className={`flex-1 overflow-y-auto px-2.5 py-2 space-y-1 border-t border-stone-100 dark:border-white/5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            isDesktopCollapsed ? "lg:hidden" : ""
          }`}
        >
          <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-400 dark:text-stone-500">
            {isDisguised ? "Histórico" : "Meus Casos de Reconquista"}
          </p>
          {sessions.length === 0 ? (
            <p className="px-2.5 py-3 text-[11px] text-stone-400 dark:text-stone-500">
              Seus casos aparecerão aqui assim que você enviar a primeira mensagem.
            </p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => selectSession(s)}
                className={`group flex items-center justify-between px-2.5 py-2 rounded-xl cursor-pointer transition-colors text-left ${
                  s.id === activeSessionId
                    ? isDisguised
                      ? "bg-white/10 text-white font-medium"
                      : "bg-rose-500/15 text-rose-950 dark:text-rose-100 font-medium"
                    : "hover:bg-stone-100 dark:hover:bg-white/[0.06] text-stone-700 dark:text-stone-300"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1 pr-1.5">
                  <svg className="w-3.5 h-3.5 text-stone-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                  </svg>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-tight truncate">{cleanDisplayTitle(s.title)}</p>
                    <span className="text-[10px] leading-tight text-stone-400 dark:text-stone-500 block mt-0.5">
                      {s.updatedAt}
                    </span>
                  </div>
                </div>
                <button
                  onClick={(e) => deleteSession(s.id, e)}
                  className="opacity-60 lg:opacity-0 lg:group-hover:opacity-100 text-stone-400 hover:text-rose-500 text-xs px-1 shrink-0 transition-opacity"
                  title="Excluir caso"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>

        <div
          className={`p-3 border-t border-stone-100 dark:border-white/10 flex items-center justify-between text-xs text-stone-500 ${
            isDesktopCollapsed ? "lg:justify-center" : ""
          }`}
        >
          <UserButton afterSignOutUrl="/" />
          <span className={`text-[11px] truncate ml-2 ${isDesktopCollapsed ? "lg:hidden" : ""}`}>
            Sincronizado na conta
          </span>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className={`flex-1 flex flex-col h-full overflow-hidden min-w-0 ${chatAreaThemeClass}`}>
        <header
          className={`relative z-20 h-14 flex items-center justify-between gap-2 px-3 sm:px-5 border-b shrink-0 ${headerThemeClass}`}
        >
          {isDisguised ? (
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href="/"
                className="w-8 h-8 rounded-full hover:bg-white/10 text-stone-200 flex items-center justify-center shrink-0 transition-colors"
                title="Voltar para o Início"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
              </Link>

              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden w-8 h-8 rounded-full hover:bg-white/10 text-stone-300 flex items-center justify-center shrink-0"
                title="Conversas"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setShowThemePicker(true)}
                className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 transition-opacity"
                title="Trocar nome ou tema discreto"
              >
                <DisguiseAvatar theme={effectiveTheme} />
                <div className="min-w-0 leading-tight">
                  <p className="text-sm font-semibold text-white truncate">
                    {safeDisguiseName}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      isWhatsApp ? "text-[#8696a0]" : "text-[#a8a8a8]"
                    }`}
                  >
                    {isLoading
                      ? "digitando..."
                      : isWhatsApp
                      ? "online"
                      : "Ativo(a) agora"}
                  </p>
                </div>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden w-9 h-9 rounded-full bg-stone-100 dark:bg-[#28121d] hover:bg-stone-200 text-stone-700 dark:text-stone-200 flex items-center justify-center shrink-0"
                title="Abrir Menu e Histórico"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
                </svg>
              </button>

              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-100/80 dark:bg-white/[0.06] hover:bg-rose-500/15 text-stone-700 dark:text-stone-200 hover:text-rose-600 dark:hover:text-rose-300 text-xs font-semibold transition-colors shrink-0"
                title="Voltar para a Tela Inicial"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
                </svg>
                <span>Início</span>
              </Link>

              <button
                type="button"
                onClick={() => setShowQuestionnaire(true)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-[#28121d] transition-colors min-w-0"
              >
                <svg className="w-4 h-4 text-rose-500 shrink-0 hidden sm:block" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                </svg>
                <span className="font-serif font-bold text-stone-900 dark:text-white text-base sm:text-lg truncate">
                  Reconquiste
                </span>
                <span className="text-xs text-stone-400">▾</span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ChatThemeButton
              effectiveTheme={effectiveTheme}
              onClick={() => setShowThemePicker(true)}
              accent="rose"
            />

            <button
              type="button"
              onClick={() => setShowQuestionnaire(true)}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                isDisguised
                  ? "bg-white/5 border-white/10 hover:bg-white/10 text-stone-300"
                  : "bg-stone-100 dark:bg-[#28121d] border-stone-200/70 dark:border-rose-300/15 hover:bg-rose-100 dark:hover:bg-[#381826] text-stone-700 dark:text-stone-200"
              }`}
              title="Ficha de Diagnóstico"
            >
              <svg
                className={`w-4 h-4 ${
                  isDisguised ? "text-stone-300" : "text-rose-500 dark:text-rose-300"
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
              </svg>
            </button>

            <button
              onClick={() => {
                if (!isPremium) setShowPaywallModal(true);
              }}
              className={`flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-lg border transition-colors ${
                isDisguised
                  ? "bg-white/5 text-stone-300 border-white/10"
                  : isPremium
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-400/30 cursor-default"
                  : "bg-rose-50 dark:bg-[#28121d] text-rose-900 dark:text-rose-200 border-rose-200 dark:border-rose-300/20"
              }`}
            >
              {!isDisguised && (
                <svg className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
                </svg>
              )}
              <span>
                {isPremium ? (
                  "VIP"
                ) : (
                  <>
                    {Math.max(0, totalAllowed - assistantRepliesCount)}/{totalAllowed}
                  </>
                )}
              </span>
            </button>

            {!isDisguised && <UserButton afterSignOutUrl="/" />}
          </div>
        </header>

        {/* BARRA DE PRÉ-VISUALIZAÇÃO E CONFIRMAÇÃO DO TEMA DISCRETO */}
        <ChatThemePreviewBar
          previewTheme={previewTheme}
          isPremium={isPremium}
          onCancel={cancelPreview}
          onConfirm={confirmPreview}
        />

        <main
          style={mainBgStyle}
          className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 max-w-3xl w-full mx-auto [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent]"
        >
          {messages.length === 0 ? (
            isDisguised ? (
              <div className="flex flex-col items-center justify-center min-h-full text-center px-2 space-y-5">
                <DisguiseEmptyPreview theme={effectiveTheme} />

                <button
                  type="button"
                  onClick={() => setShowQuestionnaire(true)}
                  className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                    isWhatsApp
                      ? "bg-[#202c33] hover:bg-[#2a3942] border-[#2a3942] text-[#d1d7db]"
                      : "bg-[#1a1a1a] hover:bg-[#262626] border-white/10 text-stone-200"
                  }`}
                >
                  Abrir Questionário de Diagnóstico
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-3 space-y-4">
                <div className="w-16 h-16 bg-gradient-to-tr from-rose-500/15 to-orange-500/10 dark:from-[#381826] dark:to-[#240e18] border border-rose-200 dark:border-rose-300/20 rounded-2xl flex items-center justify-center text-rose-600 dark:text-rose-300 shadow-md">
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                  </svg>
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
                  Operação Reconquista
                </h2>
                <p className="text-stone-500 dark:text-stone-300/80 max-w-md text-xs sm:text-sm leading-relaxed">
                  Preencha a ficha do seu caso para receber uma orientação precisa, grave um áudio desabafando ou aperte <strong>Ctrl+V para colar prints</strong> da conversa.
                </p>
                <button
                  onClick={() => setShowQuestionnaire(true)}
                  className="px-5 py-2.5 rounded-xl bg-white dark:bg-[#28121d] hover:bg-rose-50 dark:hover:bg-[#381826] border border-stone-200 dark:border-rose-300/25 text-stone-800 dark:text-stone-100 text-xs sm:text-sm font-semibold shadow-sm transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4 text-rose-500 dark:text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                  </svg>
                  <span>Abrir Questionário de Diagnóstico</span>
                </button>
              </div>
            )
          ) : (
            messages.map((m) => {
              const msgAttachments =
                Array.isArray(m.attachments) && m.attachments.length > 0
                  ? m.attachments
                  : m.attachment
                  ? [m.attachment]
                  : [];

              return m.role === "assistant" ? (
                <div key={m.id} className="space-y-3">
                  <AssistantMessageCard
                    messageId={m.id}
                    content={m.content}
                    agent="reconquista"
                    isNew={m.id === streamingMsgId}
                    copiedId={copiedId}
                    onCopy={copyMessage}
                    attachment={m.attachment}
                    attachments={m.attachments}
                    chatTheme={effectiveTheme}
                  />
                  {!isPremium && !m.isProactive && (
                    <AdBanner format="rectangle" slotId="RECONQUISTA_CHAT_INLINE" />
                  )}
                </div>
              ) : (
                <div key={m.id} className="flex flex-col items-end">
                  {msgAttachments.length > 0 && (
                    <div className="mb-2 flex flex-wrap justify-end gap-2 max-w-[88%] sm:max-w-[78%]">
                      {msgAttachments.map((att, idx) => (
                        <div
                          key={idx}
                          className={`rounded-2xl overflow-hidden border bg-black/20 shadow-md ${
                            isDisguised ? "border-white/10" : "border-rose-400/25"
                          }`}
                        >
                          {att.mimeType.startsWith("image/") && (
                            <img
                              src={att.previewUrl}
                              alt={`Print ${idx + 1}`}
                              className="max-h-60 sm:max-h-72 w-auto object-contain"
                            />
                          )}
                          {att.mimeType.startsWith("audio/") && (
                            <audio controls src={att.previewUrl} className="w-64 p-2" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {isWhatsApp ? (
                    <div className="max-w-[88%] sm:max-w-[78%] rounded-xl rounded-tr-none px-3.5 py-2.5 shadow-sm whitespace-pre-wrap leading-relaxed text-[14px] bg-[#005c4b] text-[#e9edef]">
                      <div>{formatText(m.content)}</div>
                      <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-[#aebac1]">
                        <span>{formatBubbleTime(m.id)}</span>
                        <span className="text-[#53bdeb] font-bold">✓✓</span>
                      </div>
                    </div>
                  ) : isInstagram ? (
                    <div className="max-w-[86%] sm:max-w-[75%] rounded-3xl rounded-br-md px-4 py-2.5 whitespace-pre-wrap leading-relaxed text-[14px] bg-gradient-to-br from-[#7c3aed] via-[#6366f1] to-[#3b82f6] text-white">
                      <div>{formatText(m.content)}</div>
                    </div>
                  ) : (
                    <div className="max-w-[88%] sm:max-w-[78%] rounded-3xl px-4 py-3 sm:px-5 sm:py-3.5 shadow-md whitespace-pre-wrap leading-relaxed text-sm sm:text-[15px] bg-gradient-to-br from-[#6b1630] to-[#4a0f21] text-rose-50 rounded-tr-sm border border-rose-400/20">
                      <div>{formatText(m.content)}</div>
                    </div>
                  )}

                  <div
                    className={`flex items-center gap-3 mt-1 px-2 text-[10px] sm:text-[11px] ${
                      isWhatsApp
                        ? "text-[#8696a0]"
                        : isInstagram
                        ? "text-[#737373]"
                        : "text-stone-400 dark:text-stone-500"
                    }`}
                  >
                    {isInstagram && <span>Visto</span>}
                    <button
                      type="button"
                      onClick={() => copyMessage(m.id, m.content)}
                      className="hover:text-stone-200 transition-colors flex items-center gap-1"
                    >
                      <span>{copiedId === m.id ? "Copiado" : "Copiar"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendRawMessage(m.content, msgAttachments)}
                      disabled={isLoading}
                      className="hover:text-stone-200 transition-colors flex items-center gap-1"
                    >
                      <span>Reenviar</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {isLoading &&
            (isDisguised ? (
              <div className="flex items-center gap-2 py-1">
                {isInstagram && <DisguiseAvatar theme="instagram" size="sm" />}
                <div
                  className={`px-4 py-2.5 rounded-2xl text-xs font-medium animate-pulse ${
                    isWhatsApp
                      ? "bg-[#202c33] text-[#8696a0] rounded-tl-none"
                      : "bg-[#262626] text-[#a8a8a8] rounded-bl-md"
                  }`}
                >
                  Digitando...
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 py-2">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#381826] to-[#6b1630] border border-rose-400/30 flex items-center justify-center text-rose-200 shrink-0 animate-pulse">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
                  </svg>
                </div>
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-300 font-medium">
                  <span>Lendo seu relato com atenção e sentindo o momento de vocês...</span>
                </div>
              </div>
            ))}
          <div ref={messagesEndRef} />
        </main>

        {/* BARRA DE DIGITAÇÃO */}
        <footer
          className={`relative z-20 px-3 sm:px-6 pt-2 pb-[max(0.85rem,env(safe-area-inset-bottom))] shrink-0 ${
            isWhatsApp ? "bg-[#0b141a]" : isInstagram ? "bg-black" : "bg-transparent"
          }`}
        >
          <div className="max-w-3xl mx-auto">
            {isLimitReached ? (
              <div
                className={`p-3.5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-md ${
                  isDisguised
                    ? "bg-[#202c33] text-stone-100 border border-white/10"
                    : "bg-rose-950 text-white"
                }`}
              >
                <div className="text-center sm:text-left">
                  <p className="font-serif font-bold text-xs sm:text-sm text-amber-300">
                    {canUnlockMoreWithAds
                      ? `Limite de ${totalAllowed} análise(s) gratuita(s) atingido.`
                      : `Limite máximo de ${MAX_TOTAL_FREE_REQUESTS} análises gratuitas atingido!`}
                  </p>
                  <p className="text-[11px] text-stone-300">
                    {canUnlockMoreWithAds
                      ? "Assista 1 anúncio rápido para liberar +1 análise ou desbloqueie o Plano VIP completo."
                      : "Para acessar a estratégia completa de reconquista e continuar conversando sem limites, torne-se VIP."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaywallModal(true)}
                  className="w-full sm:w-auto px-4 py-2 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs rounded-xl shadow transition-colors shrink-0"
                >
                  {canUnlockMoreWithAds ? "Liberar +1 ou VIP" : "Desbloquear Acesso VIP"}
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSend}
                className={`flex flex-col rounded-[28px] px-3 py-2 shadow-lg transition-all border ${
                  isWhatsApp
                    ? "bg-[#202c33] border-[#2a3942]"
                    : isInstagram
                    ? "bg-[#121212] border-white/15"
                    : "bg-white dark:bg-[#26121c] border-stone-300/90 dark:border-rose-300/20"
                }`}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*,audio/*,video/*"
                  multiple
                  className="hidden"
                />

                {attachments.length > 0 && (
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-2.5 pt-1 px-1 mb-1 border-b border-stone-200/60 dark:border-white/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {attachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="relative group shrink-0 w-14 h-14 rounded-2xl overflow-hidden border border-white/20 bg-black/20 shadow-sm"
                      >
                        {att.mimeType.startsWith("image/") ? (
                          <img
                            src={att.previewUrl}
                            alt={`Print ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-300 text-xs font-bold">
                            Áudio
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => removeAttachment(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 hover:bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow transition-colors"
                          title="Remover anexo"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    {attachments.length < 5 && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-14 h-14 rounded-2xl border border-dashed border-stone-400/40 hover:border-white/60 flex flex-col items-center justify-center text-stone-400 text-[10px] shrink-0 transition-colors"
                        title="Adicionar mais um print"
                      >
                        <span className="text-base leading-none">+</span>
                        <span>Print</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Adicionar Prints, Fotos ou Áudio"
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isInstagram
                        ? "bg-[#3797f0] hover:bg-[#2b85dc] text-white"
                        : isWhatsApp
                        ? "hover:bg-white/10 text-[#8696a0]"
                        : "hover:bg-stone-100 dark:hover:bg-white/10 text-stone-600 dark:text-stone-300"
                    }`}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                  </button>

                  <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onPaste={handlePaste}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    rows={Math.min(5, Math.max(1, input.split("\n").length))}
                    placeholder={
                      isDisguised
                        ? "Mensagem..."
                        : "Pergunte ao Reconquiste (ou cole prints com Ctrl+V)"
                    }
                    style={{ border: "none", outline: "none", boxShadow: "none" }}
                    className={`flex-1 bg-transparent !border-0 !ring-0 !outline-none !shadow-none appearance-none px-1 py-1 text-sm sm:text-base resize-none max-h-36 overflow-y-auto leading-normal [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
                      isWhatsApp
                        ? "text-[#e9edef] placeholder-[#8696a0]"
                        : isInstagram
                        ? "text-white placeholder-[#737373]"
                        : "text-stone-800 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-400/80"
                    }`}
                  />

                  <button
                    type="button"
                    onClick={toggleRecording}
                    title={isRecording ? "Parar gravação" : "Gravar desabafo em áudio"}
                    className={`h-9 rounded-full transition-all shrink-0 flex items-center justify-center gap-1 ${
                      isRecording
                        ? "bg-rose-600 text-white animate-pulse px-3"
                        : isWhatsApp
                        ? "w-9 hover:bg-white/10 text-[#8696a0]"
                        : "w-9 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-500 dark:text-stone-300"
                    }`}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                    </svg>
                    {isRecording && <span className="text-[11px] font-bold">{recordingSeconds}s</span>}
                  </button>

                  <button
                    type="submit"
                    disabled={isLoading || (!input.trim() && attachments.length === 0)}
                    className={`w-9 h-9 text-white rounded-full disabled:opacity-40 flex items-center justify-center shrink-0 transition-all shadow-sm ${
                      isWhatsApp
                        ? "bg-[#00a884] hover:bg-[#029676]"
                        : isInstagram
                        ? "bg-[#3797f0] hover:bg-[#2b85dc]"
                        : "bg-[#5c162e] hover:bg-[#731c3a] dark:bg-[#7a1c3a] dark:hover:bg-[#912246]"
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5L12 3m0 0l7.5 7.5M12 3v18" />
                    </svg>
                  </button>
                </div>
              </form>
            )}
          </div>
        </footer>
      </div>

      {/* MODAL DO QUESTIONÁRIO DE DIAGNÓSTICO DE RECONQUISTA */}
      {showQuestionnaire && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1c0d15] border border-rose-200 dark:border-rose-300/25 rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400">
                  Mapeamento do Caso • Opcional
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 dark:text-white mt-0.5">
                  Ficha de Diagnóstico da Reconquista
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQuestionnaire(false)}
                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-200"
              >
                Pular →
              </button>
            </div>

            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-400/30 rounded-2xl p-3 mb-5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong>Importante:</strong> Todos os campos são opcionais e você pode pular este questionário se preferir, mas <strong>quanto mais detalhes preencher, mais precisa e personalizada será a orientação da IA</strong>.
            </div>

            <form onSubmit={handleQuizSubmit} className="space-y-3.5 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">1. Quanto tempo durou a relação?</label>
                  <input
                    type="text"
                    placeholder="Ex: 2 anos e meio"
                    value={quiz.duracao}
                    onChange={(e) => setQuiz({ ...quiz, duracao: e.target.value })}
                    className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">2. Idade e gênero de cada um?</label>
                  <input
                    type="text"
                    placeholder="Ex: Eu (H, 30) / Ela (M, 28)"
                    value={quiz.idadesGeneros}
                    onChange={(e) => setQuiz({ ...quiz, idadesGeneros: e.target.value })}
                    className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">3. Ambos trabalham atualmente?</label>
                  <input
                    type="text"
                    placeholder="Ex: Ambos trabalham / Só ela trabalha..."
                    value={quiz.trabalho}
                    onChange={(e) => setQuiz({ ...quiz, trabalho: e.target.value })}
                    className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">4. Há quanto tempo estão sem conversar?</label>
                  <input
                    type="text"
                    placeholder="Ex: 4 dias / 2 semanas"
                    value={quiz.tempoSemFalar}
                    onChange={(e) => setQuiz({ ...quiz, tempoSemFalar: e.target.value })}
                    className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">5. Como era o convívio? Era comum ter discussões?</label>
                <input
                  type="text"
                  placeholder="Ex: Era tranquilo, mas nos últimos meses brigávamos por ciúmes/rotina..."
                  value={quiz.convivio}
                  onChange={(e) => setQuiz({ ...quiz, convivio: e.target.value })}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">6. Já terminaram outras vezes? Houve traição (de quem)?</label>
                <input
                  type="text"
                  placeholder="Ex: Primeiro término, sem traição / Já terminamos 2 vezes..."
                  value={quiz.historico}
                  onChange={(e) => setQuiz({ ...quiz, historico: e.target.value })}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">7. Qual foi o motivo do término e quem terminou?</label>
                <input
                  type="text"
                  placeholder="Ex: Ela terminou dizendo que estava confusa e desgastada..."
                  value={quiz.motivoQuemTerminou}
                  onChange={(e) => setQuiz({ ...quiz, motivoQuemTerminou: e.target.value })}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">8. Houve mensagens após o término?</label>
                  <input
                    type="text"
                    placeholder="Ex: Mandei texto pedindo pra voltar e fui ignorado(a)"
                    value={quiz.houveMensagens}
                    onChange={(e) => setQuiz({ ...quiz, houveMensagens: e.target.value })}
                    className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">9. Ainda se seguem? Olham os stories?</label>
                  <input
                    type="text"
                    placeholder="Ex: Nos seguimos e ela vê todos os meus stories"
                    value={quiz.redesSociais}
                    onChange={(e) => setQuiz({ ...quiz, redesSociais: e.target.value })}
                    className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">10. Último registro de conversa que tiveram ou cole o print:</label>
                <textarea
                  rows={2}
                  onPaste={handlePaste}
                  placeholder="Cole aqui a última troca de mensagens ou digite o que foi dito por último..."
                  value={quiz.ultimaConversa}
                  onChange={(e) => setQuiz({ ...quiz, ultimaConversa: e.target.value })}
                  className="w-full rounded-xl px-3.5 py-2 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  className="w-full sm:flex-1 py-3 px-5 bg-gradient-to-r from-[#6b1630] to-[#8a1c3e] hover:from-[#7d1a38] hover:to-[#9e2147] text-white font-bold rounded-2xl shadow-lg transition-all"
                >
                  Gerar Diagnóstico de Reconquista Agora →
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuestionnaire(false)}
                  className="w-full sm:w-auto py-3 px-4 bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-stone-300 font-semibold rounded-2xl border border-stone-200 dark:border-white/10"
                >
                  Ignorar e ir ao Chat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE TEMAS DISCRETOS + ANÚNCIO RECOMPENSADO INFINITO */}
      <ChatThemePickerModal
        isOpen={showThemePicker}
        onClose={() => setShowThemePicker(false)}
        activeTheme={activeTheme}
        previewTheme={previewTheme}
        disguiseName={disguiseName}
        onDisguiseNameChange={updateDisguiseName}
        onSelectTheme={selectThemeOption}
        isPremium={isPremium}
        showAdModal={showThemeAdModal}
        onCloseAdModal={() => setShowThemeAdModal(false)}
        onRewardEarned={completeThemeAdReward}
        adTheme="rose"
      />

      <RewardedAdModal
        isOpen={showPaywallModal && !isPremium}
        onClose={() => setShowPaywallModal(false)}
        onRewardEarned={handleUnlockAdBonus}
        checkoutUrl={CHECKOUT_URL}
        theme="rose"
        badgeText="Módulo Avançado • Reconquiste"
        titleText="Desbloqueie a Estratégia Completa de Reconquista"
        rewardLabel={`+1 Análise Grátis (${totalAllowed}/${MAX_TOTAL_FREE_REQUESTS})`}
        canWatchAd={canUnlockMoreWithAds}
        maxReachedText="Você atingiu o limite máximo de 10 análises com anúncios no módulo de Reconquista. Desbloqueie o acesso VIP para continuar sem limites."
      />
    </div>
  );
}