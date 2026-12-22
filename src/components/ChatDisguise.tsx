"use client";

import { useEffect, useState } from "react";
import RewardedAdModal from "@/components/RewardedAdModal";

export type ChatTheme = "default" | "whatsapp" | "instagram";

const THEME_STORAGE_KEY = "lilithlove_chat_theme_v1";
const NAME_STORAGE_KEY = "lilithlove_disguise_name_v1";

export const CHAT_THEME_LABELS: Record<ChatTheme, string> = {
  default: "Padrão LilithLove",
  whatsapp: "WhatsApp",
  instagram: "Instagram Direct",
};

export function formatBubbleTime(messageId?: string): string {
  const ts = Number(messageId);
  if (Number.isFinite(ts) && ts > 1600000000000) {
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }
  return "14:32";
}

export function useChatTheme(isPremium: boolean) {
  const [activeTheme, setActiveTheme] = useState<ChatTheme>("default");
  const [previewTheme, setPreviewTheme] = useState<ChatTheme | null>(null);
  const [disguiseName, setDisguiseName] = useState<string>("Contato");
  const [showThemePicker, setShowThemePicker] = useState<boolean>(false);
  const [showThemeAdModal, setShowThemeAdModal] = useState<boolean>(false);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (
        savedTheme === "default" ||
        savedTheme === "whatsapp" ||
        savedTheme === "instagram"
      ) {
        setActiveTheme(savedTheme);
      }
      const savedName = localStorage.getItem(NAME_STORAGE_KEY);
      if (savedName && savedName.trim()) {
        setDisguiseName(savedName.trim().slice(0, 28));
      }
    } catch (_) {}
  }, []);

  const updateDisguiseName = (nextName: string) => {
    const cleaned = nextName.slice(0, 28);
    setDisguiseName(cleaned);
    try {
      localStorage.setItem(NAME_STORAGE_KEY, cleaned.trim() || "Contato");
    } catch (_) {}
  };

  const persistTheme = (theme: ChatTheme) => {
    setActiveTheme(theme);
    setPreviewTheme(null);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_) {}
  };

  const selectThemeOption = (theme: ChatTheme) => {
    setShowThemePicker(false);
    if (theme === "default") {
      persistTheme("default");
      return;
    }
    if (theme === activeTheme && !previewTheme) {
      return;
    }
    setPreviewTheme(theme);
  };

  const cancelPreview = () => {
    setPreviewTheme(null);
    setShowThemeAdModal(false);
  };

  const confirmPreview = () => {
    if (!previewTheme) return;
    if (isPremium) {
      persistTheme(previewTheme);
      return;
    }
    setShowThemeAdModal(true);
  };

  const completeThemeAdReward = () => {
    if (previewTheme) {
      persistTheme(previewTheme);
    }
    setShowThemeAdModal(false);
  };

  const effectiveTheme: ChatTheme = previewTheme ?? activeTheme;
  const isPreviewing = previewTheme !== null;
  const safeDisguiseName = disguiseName.trim() || "Contato";

  return {
    activeTheme,
    previewTheme,
    effectiveTheme,
    isPreviewing,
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
  };
}

export function DisguiseAvatar({
  theme,
  size = "md",
}: {
  theme: ChatTheme;
  size?: "sm" | "md";
}) {
  const dims = size === "sm" ? "w-6 h-6" : "w-9 h-9";
  const iconDims = size === "sm" ? "w-3.5 h-3.5" : "w-5 h-5";

  if (theme === "instagram") {
    return (
      <div
        className={`${dims} rounded-full bg-[#262626] border border-white/15 flex items-center justify-center text-stone-400 shrink-0`}
      >
        <svg className={iconDims} fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 12c2.761 0 5-2.239 5-5s-2.239-5-5-5-5 2.239-5 5 2.239 5 5 5zm0 2c-3.866 0-7 2.239-7 5v1h14v-1c0-2.761-3.134-5-7-5z" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${dims} rounded-full bg-[#6a7175] flex items-center justify-center text-[#cfd4d6] shrink-0 overflow-hidden`}
    >
      <svg className={iconDims} fill="currentColor" viewBox="0 0 24 24">
        <path d="M12 12c2.761 0 5-2.239 5-5s-2.239-5-5-5-5 2.239-5 5 2.239 5 5 5zm0 2c-3.866 0-7 2.239-7 5v1h14v-1c0-2.761-3.134-5-7-5z" />
      </svg>
    </div>
  );
}

export function ChatThemeButton({
  effectiveTheme,
  onClick,
  accent = "rose",
}: {
  effectiveTheme: ChatTheme;
  onClick: () => void;
  accent?: "rose" | "purple";
}) {
  const isDisguised = effectiveTheme !== "default";
  const buttonStyle =
    effectiveTheme === "whatsapp"
      ? "bg-[#2a3942] hover:bg-[#364752] text-[#aebac1] border-transparent"
      : effectiveTheme === "instagram"
      ? "bg-white/10 hover:bg-white/15 text-stone-200 border-white/10"
      : accent === "purple"
      ? "bg-stone-100 dark:bg-[#221133] border-stone-200/70 dark:border-purple-400/20 hover:bg-purple-100 dark:hover:bg-[#31174a] text-purple-600 dark:text-purple-300"
      : "bg-stone-100 dark:bg-[#28121d] border-stone-200/70 dark:border-rose-300/15 hover:bg-rose-100 dark:hover:bg-[#381826] text-stone-700 dark:text-rose-300";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-8 px-2.5 rounded-lg border flex items-center gap-1.5 text-[11px] font-semibold transition-colors shrink-0 ${buttonStyle}`}
      title="Modo Discreto (WhatsApp / Instagram Direct)"
    >
      <svg
        className="w-3.5 h-3.5 shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
        />
      </svg>
      <span className="hidden sm:inline">
        {isDisguised ? CHAT_THEME_LABELS[effectiveTheme] : "Disfarce"}
      </span>
    </button>
  );
}

export function ChatThemePreviewBar({
  previewTheme,
  isPremium,
  onCancel,
  onConfirm,
}: {
  previewTheme: ChatTheme | null;
  isPremium: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!previewTheme) return null;

  const label = CHAT_THEME_LABELS[previewTheme];

  return (
    <div className="relative z-20 px-3 sm:px-5 py-2.5 bg-amber-500/15 border-b border-amber-400/30 backdrop-blur-md flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex h-2 w-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
        <p className="text-amber-100 font-medium leading-snug">
          <strong>Pré-visualização ({label}):</strong> gostou do visual discreto?
          {!isPremium && (
            <span className="text-amber-200/80">
              {" "}
              Confirme assistindo a 1 anúncio rápido.
            </span>
          )}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-stone-200 font-semibold transition-colors"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow transition-colors"
        >
          {isPremium ? "Confirmar e Ativar" : "Confirmar e Ver Anúncio"}
        </button>
      </div>
    </div>
  );
}

export function DisguiseEmptyPreview({ theme }: { theme: ChatTheme }) {
  if (theme === "default") return null;

  if (theme === "whatsapp") {
    return (
      <div className="w-full max-w-md mx-auto my-3 space-y-2.5 text-left">
        <div className="flex justify-center mb-2">
          <span className="px-3 py-1 rounded-lg bg-[#182229] text-[11px] text-[#8696a0] shadow-sm">
            HOJE
          </span>
        </div>
        <div className="flex justify-end">
          <div className="max-w-[82%] bg-[#005c4b] text-[#e9edef] rounded-lg rounded-tr-none px-3 py-2 text-xs sm:text-sm shadow">
            <p>Oi! Cheguei aqui no lugar, já tô aguardando.</p>
            <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-[#8696a0]">
              <span>14:30</span>
              <span className="text-[#53bdeb] font-bold">✓✓</span>
            </div>
          </div>
        </div>
        <div className="flex justify-start">
          <div className="max-w-[85%] bg-[#202c33] text-[#e9edef] rounded-lg rounded-tl-none px-3 py-2 text-xs sm:text-sm shadow">
            <p>
              Perfeito! Assim que você enviar sua mensagem ou print abaixo, a conversa vai continuar com essa aparência discreta.
            </p>
            <div className="flex items-center justify-end mt-1 text-[10px] text-[#8696a0]">
              <span>14:31</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto my-3 space-y-2.5 text-left">
      <div className="flex justify-center mb-2">
        <span className="text-[11px] text-[#737373] font-medium">Hoje 14:30</span>
      </div>
      <div className="flex justify-end">
        <div className="max-w-[80%] bg-gradient-to-br from-[#7c3aed] via-[#6366f1] to-[#3b82f6] text-white rounded-3xl rounded-br-md px-3.5 py-2 text-xs sm:text-sm">
          <p>Oi! Já tô por aqui, pode mandar.</p>
        </div>
      </div>
      <div className="flex items-end gap-2 justify-start">
        <DisguiseAvatar theme="instagram" size="sm" />
        <div className="max-w-[82%] bg-[#262626] text-[#f5f5f5] rounded-3xl rounded-bl-md px-3.5 py-2 text-xs sm:text-sm">
          <p>
            Tudo certo! Suas próximas análises vão aparecer nesse estilo de Direct para manter sua privacidade em público.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ChatThemePickerModal({
  isOpen,
  onClose,
  activeTheme,
  previewTheme,
  disguiseName,
  onDisguiseNameChange,
  onSelectTheme,
  isPremium,
  showAdModal,
  onCloseAdModal,
  onRewardEarned,
  adTheme = "rose",
}: {
  isOpen: boolean;
  onClose: () => void;
  activeTheme: ChatTheme;
  previewTheme: ChatTheme | null;
  disguiseName: string;
  onDisguiseNameChange: (name: string) => void;
  onSelectTheme: (theme: ChatTheme) => void;
  isPremium: boolean;
  showAdModal: boolean;
  onCloseAdModal: () => void;
  onRewardEarned: () => void;
  adTheme?: "rose" | "purple";
}) {
  const effectiveTheme = previewTheme ?? activeTheme;
  const pendingLabel = previewTheme ? CHAT_THEME_LABELS[previewTheme] : "Discreto";

  const options: {
    id: ChatTheme;
    title: string;
    desc: string;
    badge: string;
    previewBg: string;
    bubbleA: string;
    bubbleB: string;
  }[] = [
    {
      id: "default",
      title: "Padrão LilithLove",
      desc: "Visual original completo do módulo com todos os destaques.",
      badge: "Grátis",
      previewBg: "bg-[#1a0b12]",
      bubbleA: "bg-[#2c1320]",
      bubbleB: "bg-[#7a1c3a]",
    },
    {
      id: "whatsapp",
      title: "Modo WhatsApp",
      desc: "Fundo escuro, balões verdes e cabeçalho de contato comum.",
      badge: isPremium ? "VIP Liberado" : "Prévia + 1 Anúncio",
      previewBg: "bg-[#0b141a]",
      bubbleA: "bg-[#202c33]",
      bubbleB: "bg-[#005c4b]",
    },
    {
      id: "instagram",
      title: "Modo Instagram Direct",
      desc: "Fundo preto, balões roxos e topo minimalista estilo Direct.",
      badge: isPremium ? "VIP Liberado" : "Prévia + 1 Anúncio",
      previewBg: "bg-black",
      bubbleA: "bg-[#262626]",
      bubbleB: "bg-gradient-to-r from-[#7c3aed] to-[#3b82f6]",
    },
  ];

  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#1c0d15] border border-white/15 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400 block">
                  Privacidade em Público
                </span>
                <h3 className="text-lg sm:text-xl font-serif font-bold text-white mt-0.5">
                  Aparência do Chat (Disfarce)
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Simule uma conversa comum. Você visualiza antes de confirmar.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 text-stone-300 text-xs font-bold flex items-center justify-center shrink-0"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                Nome exibido no topo do chat discreto
              </label>
              <input
                type="text"
                maxLength={28}
                value={disguiseName}
                onChange={(e) => onDisguiseNameChange(e.target.value)}
                placeholder="Ex: Contato, Trabalho, Ana..."
                className="w-full rounded-xl px-3.5 py-2.5 bg-[#12070d] border border-white/15 text-sm text-white placeholder-stone-500"
              />
            </div>

            <div className="space-y-2.5">
              {options.map((opt) => {
                const isSelected = effectiveTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectTheme(opt.id)}
                    className={`w-full p-3 rounded-2xl border text-left transition-all flex items-center gap-3 ${
                      isSelected
                        ? "bg-rose-500/15 border-rose-400/60"
                        : "bg-white/[0.04] hover:bg-white/[0.08] border-white/10"
                    }`}
                  >
                    <div
                      className={`w-12 h-12 rounded-xl ${opt.previewBg} border border-white/10 p-1.5 flex flex-col justify-center gap-1 shrink-0`}
                    >
                      <div className={`h-2 w-7 rounded-full ${opt.bubbleA}`} />
                      <div className={`h-2 w-6 rounded-full self-end ${opt.bubbleB}`} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-bold text-white truncate">
                          {opt.title}
                        </p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            isSelected
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-white/10 text-stone-300"
                          }`}
                        >
                          {isSelected ? "Ativo" : opt.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <RewardedAdModal
        isOpen={showAdModal}
        onClose={onCloseAdModal}
        onRewardEarned={onRewardEarned}
        checkoutUrl="/planos"
        theme={adTheme}
        badgeText="Modo Discreto • LilithLove"
        titleText={`Ativar ${pendingLabel}`}
        descriptionText="Assista a um breve anúncio patrocinado para confirmar este template discreto agora mesmo:"
        benefits={[
          {
            title: "Discrição em Público:",
            desc: "Use o aplicativo em qualquer lugar simulando WhatsApp ou Direct.",
          },
          {
            title: "Troca Livre Sem Anúncios:",
            desc: "Assinantes VIP alternam entre todos os temas instantaneamente.",
          },
          {
            title: "Consultas Ilimitadas:",
            desc: "Envie quantos prints, áudios e textos quiser.",
          },
        ]}
        rewardLabel={`Template ${pendingLabel}`}
        canWatchAd={true}
      />
    </>
  );
}