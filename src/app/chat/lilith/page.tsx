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

interface ToolConfig {
  key: string;
  badge: string;
  title: string;
  desc: string;
  warning: string;
  buttonLabel: string;
  requireOrientation?: boolean;
  objectives?: string[];
  extraFlags?: string[];
  fields: {
    id: "f1" | "f2" | "f3";
    label: string;
    placeholder: string;
    multiline?: boolean;
  }[];
}

const ORIENTATION_OPTIONS = [
  "Homem buscando Mulher",
  "Mulher buscando Homem",
  "Mulher buscando Mulher",
  "Homem buscando Homem",
  "Não-binário / Outro",
];

function ToolSvgIcon({ type, className = "w-4 h-4" }: { type: string; className?: string }) {
  switch (type) {
    case "instagram":
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
        </svg>
      );
    case "apps_match":
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z" />
        </svg>
      );
    case "otimizar_perfil":
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
        </svg>
      );
    case "red_flags":
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m0-10.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.75c0 5.592 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.57-.598-3.75h-.152c-3.196 0-6.1-1.249-8.25-3.286zm0 13.036h.008v.008H12v-.008z" />
        </svg>
      );
    default:
      return (
        <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
        </svg>
      );
  }
}

const TOOL_CONFIGS: Record<string, ToolConfig> = {
  analise: {
    key: "analise",
    badge: "Raio-X Completo • Subtexto, Conselho & Resposta",
    title: "Analisar Conversa",
    desc: "Leia as entrelinhas da conversa, detecte sinais ocultos e receba a resposta exata.",
    warning:
      "Cole a conversa, envie prints do WhatsApp/Instagram ou conte o que está acontecendo. A Lilith vai analisar as intenções reais, aconselhar sua postura e entregar a resposta exata.",
    buttonLabel: "Analisar Conversa Agora",
    requireOrientation: false,
    objectives: [
      "Decifrar o que a pessoa realmente sente + O que responder agora",
      "Virar o jogo (pessoa esfriou, sumiu ou demora a responder)",
      "Conduzir a conversa para um encontro presencial",
      "Saber como agir após um encontro ou discussão",
    ],
    extraFlags: [
      "Analisar sinais de Red Flags e jogos emocionais",
      "Analisar traços narcisistas, manipulação ou love bombing",
    ],
    fields: [
      {
        id: "f1",
        label: "1. Qual é a relação de vocês e há quanto tempo se falam?",
        placeholder: "Ex: Ficante há 3 semanas / Contatinho do Insta / Namorado(a)...",
      },
      {
        id: "f2",
        label: "2. Cole aqui a conversa ou desabafe o que aconteceu (ou anexe prints abaixo):",
        placeholder: "Cole as mensagens recebidas ou explique o contexto da situação...",
        multiline: true,
      },
      {
        id: "f3",
        label: "3. Qual dúvida específica você quer tirar?",
        placeholder: "Ex: Quero saber se perdeu o interesse e o que responder sem parecer carente...",
      },
    ],
  },
  instagram: {
    key: "instagram",
    badge: "Estratégia Social • Stories, Direct & Feed",
    title: "Radar no Instagram: Do Story ao Encontro",
    desc: "Saia da fila dos ignorados e transforme visualizações em conversa magnética.",
    warning:
      "No Instagram, elogiar beleza ou mandar 'Oi, tudo bem?' coloca você na fila dos ignorados. Preencha seu perfil de interesse abaixo e envie o print do Story ou perfil para criar uma abertura magnética.",
    buttonLabel: "Criar Abordagem para Instagram",
    requireOrientation: true,
    objectives: [
      "Responder um Story gerando curiosidade imediata",
      "Puxar assunto pelo Direct sem ter Story postado",
      "Reativar alguém que já me segue mas nunca conversamos",
      "Transformar conversa no Direct em WhatsApp / Encontro",
    ],
    fields: [
      {
        id: "f1",
        label: "1. Vocês já se seguem ou já interagiram antes?",
        placeholder: "Ex: Seguimos um ao outro e curtimos fotos / Nunca interagimos...",
      },
      {
        id: "f2",
        label: "2. O que está no Story, destaque ou perfil dessa pessoa (ou anexe o print abaixo)?",
        placeholder: "Ex: Postou foto treinando, viajando, num café, com pet ou música...",
        multiline: true,
      },
      {
        id: "f3",
        label: "3. Qual tom você prefere passar nessa primeira mensagem?",
        placeholder: "Ex: Leve e bem-humorado(a), misterioso(a), direto(a) com charme...",
      },
    ],
  },
  apps_match: {
    key: "apps_match",
    badge: "Apps de Encontro • Tinder, Bumble, Hinge & FB Namoro",
    title: "Abertura Irresistível para Apps de Namoro",
    desc: "Fuja do 'Oi, tudo bem?' e leve a conversa do app direto para o encontro.",
    warning:
      "Selecione seu perfil de interesse e objetivo abaixo (obrigatório) e envie o print da bio, fotos ou conversa do match para gerar uma abertura que prende a atenção na primeira linha.",
    buttonLabel: "Gerar Mensagem de Match",
    requireOrientation: true,
    objectives: [
      "Primeira mensagem criativa baseada na bio ou fotos do match",
      "Sair do papo morno e despertar tensão / interesse",
      "Tirar a conversa do app e levar para o WhatsApp / Encontro",
      "Reativar um match que parou de responder",
    ],
    fields: [
      {
        id: "f1",
        label: "1. Em qual aplicativo de namoro vocês deram match?",
        placeholder: "Ex: Tinder, Bumble, Hinge, Facebook Namoro, Happn...",
      },
      {
        id: "f2",
        label: "2. O que chama atenção na Bio ou fotos do perfil (ou anexe os prints abaixo)?",
        placeholder: "Cole o texto da bio, descreva as fotos ou anexe o print do perfil...",
        multiline: true,
      },
      {
        id: "f3",
        label: "3. Qual estilo de conversa combina mais com você?",
        placeholder: "Ex: Provocante e divertido(a), elegante, direto(a) ao ponto...",
      },
    ],
  },
  otimizar_perfil: {
    key: "otimizar_perfil",
    badge: "Posicionamento & Atração • Fotos e Bio",
    title: "Perfil Magnético: Fotos & Bio de Alto Valor",
    desc: "Descubra quais fotos sabotam seus resultados e crie uma bio impossível de ignorar.",
    warning:
      "Anexe prints do seu perfil atual ou suas melhores fotos abaixo. A Lilith vai avaliar o que transmite alto valor, o que está afastando matches e escrever 3 opções de Bio prontas.",
    buttonLabel: "Avaliar Meu Perfil & Criar Bio",
    requireOrientation: true,
    objectives: [
      "Criar uma Bio magnética e autêntica para Apps de Namoro",
      "Otimizar perfil e destaques do Instagram para atrair interesse",
      "Avaliar minhas fotos atuais e escolher a melhor ordem",
      "Passar uma imagem mais confiante, madura e atraente",
    ],
    fields: [
      {
        id: "f1",
        label: "1. Qual perfil você quer otimizar hoje?",
        placeholder: "Ex: Tinder, Bumble, Hinge, Facebook Namoro ou Instagram...",
      },
      {
        id: "f2",
        label: "2. O que está escrito na sua Bio hoje e quais são seus hobbies/diferenciais?",
        placeholder: "Ex: Gosto de viajar, treinar, cozinhar, sou engenheiro(a)... (anexe prints das fotos abaixo)",
        multiline: true,
      },
      {
        id: "f3",
        label: "3. Que tipo de conexão você quer atrair com esse perfil?",
        placeholder: "Ex: Pessoas interessantes para sair sem enrolação / Relacionamento sério...",
      },
    ],
  },
  red_flags: {
    key: "red_flags",
    badge: "Scanner Comportamental • Manipulação & Narcisismo",
    title: "Raio-X de Manipulação & Red Flags",
    desc: "Desmascare joguinhos, narcisismo, love bombing e falta de interesse real.",
    warning:
      "Pessoas manipuladoras ou narcisistas dão sinais sutis logo nas primeiras conversas. Cole os prints ou mensagens suspeitas abaixo para uma leitura fria e sem filtro.",
    buttonLabel: "Escanear Red Flags Agora",
    requireOrientation: false,
    objectives: [
      "Verificar se a pessoa está fazendo joguinho ou manipulação",
      "Identificar sinais de narcisismo, love bombing ou gaslighting",
      "Descobrir se sou apenas 'estepe emocional' ou contatinho reserva",
      "Saber se vale a pena insistir ou cortar contato agora",
    ],
    fields: [
      {
        id: "f1",
        label: "1. Há quanto tempo vocês estão conversando ou saindo?",
        placeholder: "Ex: 2 semanas / 3 meses / Acabamos de nos conhecer...",
      },
      {
        id: "f2",
        label: "2. Cole as mensagens suspeitas ou descreva a atitude que acendeu seu alerta:",
        placeholder: "Ex: Some no fim de semana, fala muito de ex, promete e não cumpre... (ou cole prints abaixo)",
        multiline: true,
      },
      {
        id: "f3",
        label: "3. Como essa pessoa reage quando você cobra coerência ou faz pergunta direta?",
        placeholder: "Ex: Muda de assunto, se faz de vítima, diz que sou inseguro(a)...",
      },
    ],
  },
};

const STORAGE_KEY = "lilithlove_sessions_v1";
const CLOUD_KEY = "lilith";
const CHECKOUT_URL = "/planos";

const cleanDisplayTitle = (rawTitle: string) =>
  (rawTitle || "Nova Consulta").replace(/^[^\wÀ-ÿ]+/, "").trim() || "Nova Consulta";

const filterNonEmptySessions = (list: ChatSession[]) =>
  (Array.isArray(list) ? list : []).filter(
    (s) => Array.isArray(s.messages) && s.messages.length > 0
  );

export default function LilithChat() {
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

  const [showCaseSelector, setShowCaseSelector] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolConfig | null>(null);
  const [selectedOrientation, setSelectedOrientation] = useState<string>("");
  const [selectedObjective, setSelectedObjective] = useState<string>("");
  const [selectedFlags, setSelectedFlags] = useState<string[]>([]);
  const [formError, setFormError] = useState<string>("");
  const [toolForm, setToolForm] = useState({ f1: "", f2: "", f3: "" });

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const initialPromptHandledRef = useRef(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalFileInputRef = useRef<HTMLInputElement>(null);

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

  const BASE_FREE_LIMIT = 5;
  const totalAllowed = BASE_FREE_LIMIT + bonusLimit;
  const assistantRepliesCount = messages.filter(
    (m) => m.role === "assistant" && !m.isProactive
  ).length;
  const isLimitReached = !isPremium && assistantRepliesCount >= totalAllowed;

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
      const firstUserMsg = updatedMsgs.find((m) => m.role === "user")?.content || "Nova Consulta";
      const cleanTitle =
        firstUserMsg
          .replace(/^[^\wÀ-ÿ]+/, "")
          .replace(/^MÓDULO LILITH:\s*/i, "")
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
    const dueMessages = consumeDueFollowUps("lilith", targetSessionId);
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
    const action = params.get("action");
    const sessionParam = params.get("session")?.trim() || "";
    const urlPrompt = params.get("prompt")?.trim() || "";
    let quickPrompt = urlPrompt;
    if (!quickPrompt) {
      try {
        quickPrompt = sessionStorage.getItem("lilith_quick_prompt")?.trim() || "";
      } catch (_) {}
    }

    const matchedLocal = sessionParam
      ? localSessions.find((s) => s.id === sessionParam)
      : null;

    if (matchedLocal) {
      setActiveSessionId(matchedLocal.id);
      setMessages(matchedLocal.messages);
      setBonusLimit(matchedLocal.bonusLimit || 0);
      window.history.replaceState(null, "", "/chat/lilith");
    } else if (quickPrompt && !initialPromptHandledRef.current) {
      initialPromptHandledRef.current = true;
      try {
        sessionStorage.removeItem("lilith_quick_prompt");
      } catch (_) {}
      const draftId = Date.now().toString();
      setActiveSessionId(draftId);
      setMessages([]);
      setBonusLimit(0);
      window.history.replaceState(null, "", "/chat/lilith");
      setTimeout(() => {
        sendRawMessage(quickPrompt, [], draftId, []);
      }, 60);
    } else if (action) {
      const toolPicked = TOOL_CONFIGS[action] || TOOL_CONFIGS.analise;
      startDraftSession(toolPicked);
      window.history.replaceState(null, "", "/chat/lilith");
    } else if (localSessions.length > 0) {
      setActiveSessionId(localSessions[0].id);
      setMessages(localSessions[0].messages);
      setBonusLimit(localSessions[0].bonusLimit || 0);
    } else {
      startDraftSession(null);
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
            window.history.replaceState(null, "", "/chat/lilith");
            try {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanCloud));
            } catch (_) {}
            return;
          }

          if (!action && !quickPrompt && cleanCloud.length > 0) {
            if (cleanCloud.length >= localSessions.length) {
              setSessions(cleanCloud);
              setActiveSessionId(cleanCloud[0].id);
              setMessages(cleanCloud[0].messages || []);
              setBonusLimit(cleanCloud[0].bonusLimit || 0);
              try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanCloud));
              } catch (_) {}
            }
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

  const openToolModal = (tool: ToolConfig) => {
    setToolForm({ f1: "", f2: "", f3: "" });
    setSelectedObjective(tool.objectives?.[0] || "");
    setSelectedFlags([]);
    setFormError("");
    setActiveTool(tool);
  };

  const toggleFlag = (flag: string) => {
    setSelectedFlags((prev) =>
      prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag]
    );
  };

  const startDraftSession = (pickedTool: ToolConfig | null = null) => {
    const newId = Date.now().toString();
    setActiveSessionId(newId);
    setMessages([]);
    setBonusLimit(0);
    setStreamingMsgId(null);
    setIsSidebarOpen(false);
    setShowCaseSelector(false);

    if (pickedTool) {
      openToolModal(pickedTool);
    }
  };

  const selectSession = (session: ChatSession) => {
    setActiveSessionId(session.id);
    setMessages(session.messages);
    setBonusLimit(session.bonusLimit || 0);
    setStreamingMsgId(null);
    setIsSidebarOpen(false);
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    clearFollowUpsForSession("lilith", id);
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
        startDraftSession(null);
      }
    }
  };

  const handleUnlockAdBonus = () => {
    const nextBonus = bonusLimit + 3;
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
      alert("Permita o acesso ao microfone no navegador para gravar seu áudio.");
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

  const sendRawMessage = async (
    textToSend: string,
    attachListToSend: Attachment[] = [],
    overrideSessionId?: string,
    overrideBaseMessages?: Message[]
  ) => {
    if (isLimitReached) {
      setShowPaywallModal(true);
      return;
    }
    if ((!textToSend.trim() && attachListToSend.length === 0) || isLoading) return;

    const currentSessionId = overrideSessionId || activeSessionId || Date.now().toString();
    const baseMsgs = overrideBaseMessages ?? messages;

    ensureNotificationPermission();
    clearFollowUpsForSession("lilith", currentSessionId);

    const userMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content:
        textToSend.trim() ||
        (attachListToSend.length > 1
          ? `Analise estas ${attachListToSend.length} prints em sequência.`
          : "Analise este arquivo que estou enviando."),
      attachment: attachListToSend[0] || undefined,
      attachments: attachListToSend.length > 0 ? attachListToSend : undefined,
    };

    const updatedMessages = [...baseMsgs, userMsg];
    setMessages(updatedMessages);
    saveToHistory(updatedMessages, bonusLimit, currentSessionId);
    setInput("");
    setAttachments([]);
    setIsLoading(true);

    try {
      const res = await fetch("/api/chatgpt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages, isPremium }),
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

      notifyReplyReadyIfBackground("lilith", currentSessionId, replyContent);

      if (data.followup?.message && data.followup?.delayHours) {
        scheduleSmartFollowUp({
          agent: "lilith",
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
          content: "Oscilação momentânea na rede. Use o botão Reenviar logo abaixo da sua mensagem.",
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

  const handleToolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTool) return;

    if (activeTool.requireOrientation && !selectedOrientation) {
      setFormError("Por favor, selecione o seu perfil de interesse acima para a Lilith calibrar a abordagem.");
      return;
    }

    const partes: string[] = [];
    if (activeTool.requireOrientation && selectedOrientation) {
      partes.push(`• Perfil / Interesse: ${selectedOrientation}`);
    }
    if (selectedObjective) {
      partes.push(`• Objetivo Principal: ${selectedObjective}`);
    }
    if (selectedFlags.length > 0) {
      partes.push(`• Radar Extra Solicitado: ${selectedFlags.join(" + ")}`);
    }

    activeTool.fields.forEach((f) => {
      const val = toolForm[f.id]?.trim();
      if (val) partes.push(`• ${f.label.replace(/^\d+\.\s*/, "")} ${val}`);
    });

    const currentTool = activeTool;
    setActiveTool(null);

    if (partes.length === 0 && attachments.length === 0) return;

    if (!isPremium) {
      showPostFormInterstitialOnce();
    }

    const promptMontado = `MÓDULO LILITH: ${currentTool.title.toUpperCase()}\n${partes.join(
      "\n"
    )}\n\nAplique sua leitura comportamental e emocional para este cenário (${
      currentTool.title
    }), entregando diagnóstico objetivo, conselho de postura e mensagem magnética.`;

    await sendRawMessage(promptMontado, attachments);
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

      {/* BARRA LATERAL RETRÁTIL */}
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
            title="Menu"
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
            onClick={() => startDraftSession(null)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-xs transition-colors shadow-sm ${
              isWhatsApp
                ? "bg-[#00a884] hover:bg-[#029676] text-[#0b141a]"
                : isInstagram
                ? "bg-[#262626] hover:bg-[#333333] text-white"
                : "bg-[#381826] hover:bg-[#4a2033] text-rose-100"
            } ${isDesktopCollapsed ? "lg:justify-center lg:px-0" : ""}`}
            title="Nova Conversa"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            <span className={isDesktopCollapsed ? "lg:hidden" : ""}>
              {isDisguised ? "Nova Conversa" : "Nova Análise"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsSidebarOpen(false);
              setShowCaseSelector(true);
            }}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${
              isDesktopCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
            title="Análises de Conversa"
          >
            <svg className="w-4 h-4 text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
            </svg>
            <span className={isDesktopCollapsed ? "lg:hidden" : ""}>Análises de Conversa</span>
          </button>

          <Link
            href="/chat/reconquista"
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/[0.06] text-xs font-medium transition-colors ${
              isDesktopCollapsed ? "lg:justify-center lg:px-0" : ""
            }`}
            title="Operação Reconquista"
          >
            <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
            </svg>
            <span className={isDesktopCollapsed ? "lg:hidden" : ""}>Operação Reconquista</span>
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
            {isDisguised ? "Histórico" : "Minhas Consultas"}
          </p>
          {sessions.length === 0 ? (
            <p className="px-2.5 py-3 text-[11px] text-stone-400 dark:text-stone-500">
              Suas conversas aparecerão aqui assim que você enviar a primeira mensagem.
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
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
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
                  title="Excluir consulta"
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

      {/* ÁREA PRINCIPAL DO CHAT */}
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
                onClick={() => setShowCaseSelector(true)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-[#28121d] transition-colors min-w-0"
              >
                <span className="font-serif font-bold text-stone-900 dark:text-white text-base sm:text-lg truncate">
                  Lilith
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
              onClick={() => setShowCaseSelector(true)}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                isDisguised
                  ? "bg-white/5 border-white/10 hover:bg-white/10 text-stone-300"
                  : "bg-stone-100 dark:bg-[#28121d] border-stone-200/70 dark:border-rose-300/15 hover:bg-rose-100 dark:hover:bg-[#381826] text-stone-700 dark:text-stone-200"
              }`}
              title="Escolher Análise de Conversa"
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
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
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

        {/* ÁREA DE MENSAGENS */}
        <main
          style={mainBgStyle}
          className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 max-w-3xl w-full mx-auto [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent]"
        >
          {messages.length === 0 ? (
            isDisguised ? (
              <div className="flex flex-col items-center justify-center min-h-full text-center px-2 space-y-5">
                <DisguiseEmptyPreview theme={effectiveTheme} />

                <div className="flex flex-wrap justify-center gap-2 max-w-md">
                  {Object.values(TOOL_CONFIGS).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => openToolModal(t)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
                        isWhatsApp
                          ? "bg-[#202c33] hover:bg-[#2a3942] border-[#2a3942] text-[#d1d7db]"
                          : "bg-[#1a1a1a] hover:bg-[#262626] border-white/10 text-stone-200"
                      }`}
                    >
                      {t.title}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center px-3 space-y-4">
                <div className="w-16 h-16 bg-gradient-to-tr from-rose-500/15 to-amber-500/10 dark:from-[#381826] dark:to-[#240e18] border border-rose-200 dark:border-rose-300/20 rounded-2xl flex items-center justify-center text-rose-600 dark:text-rose-300 shadow-md">
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
                  </svg>
                </div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-stone-800 dark:text-stone-100">
                  Como a Lilith pode te ajudar agora?
                </h2>
                <p className="text-stone-500 dark:text-stone-300/80 max-w-md text-xs sm:text-sm leading-relaxed">
                  Escolha abaixo o cenário que deseja analisar ou descreva a situação.
                </p>

                <div className="flex flex-wrap justify-center gap-2.5 max-w-xl pt-2">
                  {Object.values(TOOL_CONFIGS).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => openToolModal(t)}
                      className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#28121d] hover:bg-rose-50 dark:hover:bg-[#381826] border border-stone-200/80 dark:border-rose-300/20 text-xs font-semibold text-stone-700 dark:text-stone-100 shadow-sm transition-all flex items-center gap-2"
                    >
                      <ToolSvgIcon type={t.key} className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" />
                      <span>{t.title}</span>
                    </button>
                  ))}
                </div>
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
                    agent="lilith"
                    isNew={m.id === streamingMsgId}
                    copiedId={copiedId}
                    onCopy={copyMessage}
                    attachment={m.attachment}
                    attachments={m.attachments}
                    chatTheme={effectiveTheme}
                  />
                  {!isPremium && !m.isProactive && (
                    <AdBanner format="rectangle" slotId="LILITH_CHAT_INLINE" />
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
                  <span>Lilith está lendo as entrelinhas do seu relato...</span>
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
                    Você atingiu o limite de {totalAllowed} mensagens gratuitas deste caso.
                  </p>
                  <p className="text-[11px] text-stone-300">
                    Libere mais mensagens com anúncio ou desbloqueie o acesso ilimitado.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaywallModal(true)}
                  className="w-full sm:w-auto px-4 py-2 bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs rounded-xl shadow transition-colors shrink-0"
                >
                  Desbloquear Agora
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
                        : "Envie mais detalhes ou cole novos prints (Ctrl+V)"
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
                    title={isRecording ? "Parar gravação" : "Gravar áudio"}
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

      {/* MODAL DE ESCOLHA DE ANÁLISE */}
      {showCaseSelector && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1c0d15] border border-rose-200 dark:border-rose-300/20 rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl my-auto max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400 block">
                  Análises de Conversa • LilithLove
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 dark:text-white mt-0.5">
                  Como a Lilith pode te ajudar agora?
                </h3>
                <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
                  Escolha abaixo o cenário que deseja analisar:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCaseSelector(false)}
                className="w-8 h-8 rounded-full bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 flex items-center justify-center font-bold shrink-0"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
              {Object.values(TOOL_CONFIGS).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => startDraftSession(t)}
                  className="flex items-start gap-3 p-3.5 rounded-2xl bg-stone-50 dark:bg-[#28121d] hover:bg-rose-50 dark:hover:bg-[#381826] border border-stone-200/80 dark:border-rose-300/15 hover:border-rose-300 dark:hover:border-rose-400/40 text-left transition-all group"
                >
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 dark:bg-white/10 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0 group-hover:scale-110 transition-transform">
                    <ToolSvgIcon type={t.key} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-xs sm:text-sm text-stone-800 dark:text-stone-100 mb-0.5">
                      {t.title}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-300/80 leading-snug">
                      {t.desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-stone-100 dark:border-white/10 text-xs">
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <Link
                  href="/chat/reconquista"
                  className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-[#28121d] text-rose-800 dark:text-rose-200 font-semibold border border-rose-200 dark:border-rose-400/25 flex items-center gap-1.5"
                >
                  <span>Operação Reconquista →</span>
                </Link>
                <Link
                  href="/chat/mistico"
                  className="px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 font-semibold border border-purple-200 dark:border-purple-400/25 flex items-center gap-1.5"
                >
                  <span>Ir para Oráculo Astral →</span>
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setShowCaseSelector(false)}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 font-semibold hover:bg-stone-200"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DA FICHA DE ANÁLISE */}
      {activeTool && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1c0d15] border border-rose-200 dark:border-rose-300/25 rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl my-auto max-h-[92dvh] overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/10 dark:bg-[#28121d] border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-300 shrink-0">
                  <ToolSvgIcon type={activeTool.key} className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400 block">
                    {activeTool.badge}
                  </span>
                  <h3 className="text-lg sm:text-2xl font-serif font-bold text-stone-900 dark:text-white">
                    {activeTool.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTool(null)}
                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300 hover:bg-stone-200 shrink-0"
              >
                Fechar ✕
              </button>
            </div>

            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-400/30 rounded-2xl p-3 mb-5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong>Orientação:</strong> {activeTool.warning}
            </div>

            <form onSubmit={handleToolSubmit} className="space-y-4 text-xs sm:text-sm">
              {activeTool.requireOrientation && (
                <div>
                  <label className="block font-bold text-stone-800 dark:text-stone-100 mb-2">
                    Qual é o seu perfil e interesse? <span className="text-rose-500">* (Obrigatório)</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ORIENTATION_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setSelectedOrientation(opt);
                          setFormError("");
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                          selectedOrientation === opt
                            ? "bg-rose-900 dark:bg-rose-600 text-white border-rose-500 shadow-sm"
                            : "bg-stone-50 dark:bg-[#28121d] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-rose-300/15 hover:border-rose-400/50"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {formError && (
                    <p className="text-xs text-rose-500 font-semibold mt-1.5">{formError}</p>
                  )}
                </div>
              )}

              {activeTool.objectives && activeTool.objectives.length > 0 && (
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                    Qual é o seu objetivo principal?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeTool.objectives.map((obj) => (
                      <button
                        key={obj}
                        type="button"
                        onClick={() => setSelectedObjective(obj)}
                        className={`text-left p-2.5 rounded-xl border text-xs font-medium transition-all ${
                          selectedObjective === obj
                            ? "bg-rose-950/90 dark:bg-[#3b1526] text-rose-100 border-rose-400/50 shadow-sm"
                            : "bg-stone-50 dark:bg-[#28121d] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-rose-300/15 hover:bg-rose-50/50"
                        }`}
                      >
                        ✦ {obj}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTool.fields.map((field) => (
                <div key={field.id}>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1">
                    {field.label}
                  </label>
                  {field.multiline ? (
                    <textarea
                      rows={3}
                      onPaste={handlePaste}
                      placeholder={field.placeholder}
                      value={toolForm[field.id]}
                      onChange={(e) => setToolForm({ ...toolForm, [field.id]: e.target.value })}
                      className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    />
                  ) : (
                    <input
                      type="text"
                      onPaste={handlePaste}
                      placeholder={field.placeholder}
                      value={toolForm[field.id]}
                      onChange={(e) => setToolForm({ ...toolForm, [field.id]: e.target.value })}
                      className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#28121d] border border-stone-200 dark:border-rose-300/15 text-stone-800 dark:text-stone-100"
                    />
                  )}
                </div>
              ))}

              {activeTool.extraFlags && activeTool.extraFlags.length > 0 && (
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                    Varredura Extra Opcional (Marque se desconfia de algo):
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {activeTool.extraFlags.map((flag) => {
                      const isChecked = selectedFlags.includes(flag);
                      return (
                        <button
                          key={flag}
                          type="button"
                          onClick={() => toggleFlag(flag)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-2 ${
                            isChecked
                              ? "bg-rose-900/90 dark:bg-rose-600/30 text-white dark:text-rose-200 border-rose-400 shadow-sm"
                              : "bg-stone-50 dark:bg-[#28121d] text-stone-600 dark:text-stone-300 border-stone-200 dark:border-rose-300/15 hover:border-rose-400/40"
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center text-[10px] border ${
                              isChecked
                                ? "bg-rose-500 border-rose-400 text-white"
                                : "border-stone-400/60"
                            }`}
                          >
                            {isChecked ? "✓" : ""}
                          </span>
                          <span>{flag}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold text-stone-700 dark:text-stone-200 mb-1.5">
                  Anexar Prints (Opcional • até 5 imagens)
                </label>
                <input
                  type="file"
                  ref={modalFileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  multiple
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => modalFileInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-[#28121d] hover:bg-rose-500/15 border border-dashed border-stone-300 dark:border-rose-300/30 text-xs font-semibold text-stone-700 dark:text-rose-200 flex items-center gap-2 transition-colors"
                  >
                    <span>+ Anexar Prints da Galeria (ou use Ctrl+V)</span>
                  </button>

                  {attachments.map((att, idx) => (
                    <div
                      key={idx}
                      className="relative w-12 h-12 rounded-xl overflow-hidden border border-rose-300/40"
                    >
                      <img src={att.previewUrl} alt="Print" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeAttachment(idx)}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white text-[9px] flex items-center justify-center"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  className="w-full py-3.5 px-5 bg-gradient-to-r from-[#6b1630] to-[#8a1c3e] hover:from-[#7d1a38] hover:to-[#9e2147] text-white font-bold rounded-2xl shadow-lg transition-all"
                >
                  {activeTool.buttonLabel} →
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
      />
    </div>
  );
}