import { isNativeApp } from "@/lib/admob";

export type AgentType = "lilith" | "reconquista" | "mistico";

export interface SmartFollowUpPayload {
  delayHours: number;
  message: string;
}

interface PendingFollowUp {
  id: string;
  notificationId: number;
  agent: AgentType;
  sessionId: string;
  message: string;
  triggerAt: number;
}

const PENDING_FOLLOWUPS_KEY = "lilithlove_pending_followups_v1";
const PERMISSION_ASKED_KEY = "lilithlove_notif_perm_asked_v1";
const THEME_STORAGE_KEY = "lilithlove_chat_theme_v1";
const NAME_STORAGE_KEY = "lilithlove_disguise_name_v1";

let appIsActive = true;

export function setAppActiveState(active: boolean) {
  appIsActive = active;
}

export function isAppInBackground(): boolean {
  if (!appIsActive) return true;
  if (typeof document !== "undefined" && document.hidden) return true;
  return false;
}

function hashToNotificationId(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const positive = Math.abs(hash) % 2000000000;
  return positive < 1000 ? positive + 1000 : positive;
}

function getDisguiseConfig(): { isDisguised: boolean; displayName: string } {
  try {
    const theme = localStorage.getItem(THEME_STORAGE_KEY);
    const isDisguised = theme === "whatsapp" || theme === "instagram";
    const rawName = localStorage.getItem(NAME_STORAGE_KEY)?.trim() || "";
    return {
      isDisguised,
      displayName: rawName || "Contato",
    };
  } catch (_) {
    return { isDisguised: false, displayName: "Contato" };
  }
}

function getAgentDisplayName(agent: AgentType): string {
  if (agent === "reconquista") return "Reconquiste";
  if (agent === "mistico") return "Oráculo";
  return "Lilith";
}

function readPendingFollowUps(): PendingFollowUp[] {
  try {
    const raw = localStorage.getItem(PENDING_FOLLOWUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writePendingFollowUps(items: PendingFollowUp[]) {
  try {
    localStorage.setItem(PENDING_FOLLOWUPS_KEY, JSON.stringify(items));
  } catch (_) {}
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!isNativeApp()) return false;

  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const status = await LocalNotifications.checkPermissions();
    if (status.display === "granted") return true;

    const alreadyAsked = sessionStorage.getItem(PERMISSION_ASKED_KEY) === "true";
    if (alreadyAsked) return false;

    sessionStorage.setItem(PERMISSION_ASKED_KEY, "true");
    const req = await LocalNotifications.requestPermissions();
    return req.display === "granted";
  } catch (_) {
    return false;
  }
}

export async function notifyReplyReadyIfBackground(
  agent: AgentType,
  sessionId: string,
  replyText: string
): Promise<void> {
  if (!isNativeApp()) return;
  if (!isAppInBackground()) return;

  try {
    const granted = await ensureNotificationPermission();
    if (!granted) return;

    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const { isDisguised, displayName } = getDisguiseConfig();

    const cleanSnippet = replyText
      .replace(/[#*_>`]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 95);

    const title = isDisguised
      ? displayName
      : `${getAgentDisplayName(agent)} respondeu`;

    const body = isDisguised
      ? "Nova mensagem"
      : cleanSnippet
      ? `${cleanSnippet}${replyText.length > 95 ? "..." : ""}`
      : "Sua análise está pronta para leitura.";

    const notifId = hashToNotificationId(`reply_${agent}_${Date.now()}`);

    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title,
          body,
          schedule: { at: new Date(Date.now() + 400) },
          extra: {
            route: `/chat/${agent}?session=${encodeURIComponent(sessionId)}`,
            agent,
            sessionId,
          },
        },
      ],
    });
  } catch (_) {}
}

export async function scheduleSmartFollowUp(params: {
  agent: AgentType;
  sessionId: string;
  delayHours: number;
  message: string;
}): Promise<void> {
  const cleanMsg = (params.message || "").replace(/\s+/g, " ").trim();
  if (!cleanMsg || !params.sessionId) return;

  const safeHours = Math.min(168, Math.max(1, Math.round(params.delayHours)));
  const triggerAt = Date.now() + safeHours * 60 * 60 * 1000;
  const notificationId = hashToNotificationId(
    `followup_${params.agent}_${params.sessionId}`
  );

  // Salva o acompanhamento pendente para entrar no chat quando vencer o prazo (Web e Android)
  const existing = readPendingFollowUps();
  const withoutSameSession = existing.filter(
    (item) =>
      !(item.agent === params.agent && item.sessionId === params.sessionId)
  );

  const nextItem: PendingFollowUp = {
    id: `fu_${Date.now()}`,
    notificationId,
    agent: params.agent,
    sessionId: params.sessionId,
    message: cleanMsg,
    triggerAt,
  };

  writePendingFollowUps([...withoutSameSession, nextItem]);

  if (!isNativeApp()) return;

  try {
    const granted = await ensureNotificationPermission();
    if (!granted) return;

    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const { isDisguised, displayName } = getDisguiseConfig();

    // Cancela agendamento anterior desse mesmo caso para nunca duplicar
    try {
      await LocalNotifications.cancel({
        notifications: [{ id: notificationId }],
      });
    } catch (_) {}

    const title = isDisguised
      ? displayName
      : `${getAgentDisplayName(params.agent)} • Como foi?`;

    const body = isDisguised
      ? "Oi, tudo bem? Passando pra saber como foi."
      : cleanMsg.slice(0, 150);

    await LocalNotifications.schedule({
      notifications: [
        {
          id: notificationId,
          title,
          body,
          schedule: { at: new Date(triggerAt) },
          extra: {
            route: `/chat/${params.agent}?session=${encodeURIComponent(
              params.sessionId
            )}`,
            agent: params.agent,
            sessionId: params.sessionId,
          },
        },
      ],
    });
  } catch (_) {}
}

export function consumeDueFollowUps(
  agent: AgentType,
  sessionId: string
): string[] {
  if (!sessionId) return [];
  const all = readPendingFollowUps();
  const now = Date.now();

  const due: PendingFollowUp[] = [];
  const remaining: PendingFollowUp[] = [];

  for (const item of all) {
    if (
      item.agent === agent &&
      item.sessionId === sessionId &&
      item.triggerAt <= now
    ) {
      due.push(item);
    } else {
      remaining.push(item);
    }
  }

  if (due.length > 0) {
    writePendingFollowUps(remaining);
  }

  return due.map((item) => item.message);
}

export async function clearFollowUpsForSession(
  agent: AgentType,
  sessionId: string
): Promise<void> {
  const all = readPendingFollowUps();
  const toCancel = all.filter(
    (item) => item.agent === agent && item.sessionId === sessionId
  );
  const remaining = all.filter(
    (item) => !(item.agent === agent && item.sessionId === sessionId)
  );
  writePendingFollowUps(remaining);

  if (!isNativeApp() || toCancel.length === 0) return;

  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    await LocalNotifications.cancel({
      notifications: toCancel.map((item) => ({ id: item.notificationId })),
    });
  } catch (_) {}
}