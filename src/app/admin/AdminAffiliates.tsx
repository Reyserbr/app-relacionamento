'use client';

import { useState, useEffect } from 'react';

interface Affiliate {
  id?: number;
  clerk_user_id: string;
  email: string;
  cakto_affiliate_link: string;
  is_active: boolean;
  total_referrals: number;
}

interface Stats {
  totalAffiliates: number;
  activeAffiliates: number;
  totalPremium: number;
  totalUsers: number;
  totalReferrals: number;
}

interface PlanItem {
  id: string;
  name: string;
  badge: string;
  price: string;
  period: string;
  checkoutUrl: string;
  benefits: string[];
  buttonText: string;
}

interface BannerItem {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  linkUrl?: string;
  hideOnAndroid?: boolean;
  active: boolean;
}

interface AppNotification {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  linkUrl?: string;
  linkLabel?: string;
  showPopup?: boolean;
  createdAt: string;
}

const ADMIN_LESSONS_LIST = [
  { id: 'cz_1', track: '🛑 Contato Zero', title: 'Aula 01 (Grátis): A Neurociência da Ausência' },
  { id: 'cz_2', track: '🛑 Contato Zero', title: 'Aula 02 (VIP): Guerra Silenciosa nos Stories' },
  { id: 'cz_3', track: '🛑 Contato Zero', title: 'Aula 03 (VIP): Testes de Migalha (Breadcrumbing)' },
  { id: 'ap_1', track: '✨ Amor Próprio', title: 'Aula 01 (Grátis): Desintoxicação de Dopamina' },
  { id: 'ap_2', track: '✨ Amor Próprio', title: 'Aula 02 (VIP): A Síndrome do Salvador e o Fim da Carência' },
  { id: 'cf_1', track: '🔥 Confiança', title: 'Aula 01 (Grátis): A Lei do Menor Esforço' },
  { id: 'cf_2', track: '🔥 Confiança', title: 'Aula 02 (VIP): Domínio de Presença no Encontro' },
];

function Spinner({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function StatCard({ label, value, tint }: { label: string; value: number | string; tint: string }) {
  return (
    <div className={`rounded-2xl p-5 text-center shadow-sm ${tint}`}>
      <p className="text-3xl font-bold">{value}</p>
      <p className="text-sm mt-1 opacity-80">{label}</p>
    </div>
  );
}

function parseAffiliateLinks(rawLink: string) {
  const raw = String(rawLink ?? '').trim();
  if (raw.includes('||PENDING::')) {
    const [approved, pending] = raw.split('||PENDING::');
    return { approved: approved.trim(), pending: pending.trim() };
  }
  if (raw.startsWith('PENDING::')) {
    return { approved: '', pending: raw.replace('PENDING::', '').trim() };
  }
  return { approved: raw, pending: '' };
}

export default function AdminAffiliates() {
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [feedbackStats, setFeedbackStats] = useState<{ likes: number; dislikes: number }>({ likes: 0, dislikes: 0 });

  // 7 Alavancas Globais
  const [programOpen, setProgramOpen] = useState(true);
  const [communityOpen, setCommunityOpen] = useState(false);
  const [tracksOpen, setTracksOpen] = useState(false);
  const [salesPopupOpen, setSalesPopupOpen] = useState(true);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [hideAndroidCheckout, setHideAndroidCheckout] = useState(true);
  const [googleLoginEnabled, setGoogleLoginEnabled] = useState(true);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  // E-mail oficial de suporte
  const [supportEmail, setSupportEmail] = useState('suporte@lilithlove.site');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailSavedMsg, setEmailSavedMsg] = useState('');

  // Central de Notificações Própria
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifImageUrl, setNotifImageUrl] = useState('');
  const [notifLinkUrl, setNotifLinkUrl] = useState('');
  const [notifLinkLabel, setNotifLinkLabel] = useState('Conferir Agora');
  const [notifShowPopup, setNotifShowPopup] = useState(true);
  const [savingNotif, setSavingNotif] = useState(false);
  const [uploadingNotifImg, setUploadingNotifImg] = useState(false);
  const [notifSavedMsg, setNotifSavedMsg] = useState('');

  // Carrossel de Banners da Home (com upload direto)
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [savingBanners, setSavingBanners] = useState(false);
  const [uploadingBannerIdx, setUploadingBannerIdx] = useState<number | null>(null);
  const [bannerUploadError, setBannerUploadError] = useState('');
  const [bannersSavedMsg, setBannersSavedMsg] = useState('');

  // Configurações de Rede de Anúncios
  const [adsProvider, setAdsProvider] = useState<'adsense' | 'custom'>('adsense');
  const [adsenseClientId, setAdsenseClientId] = useState('');
  const [adsenseBannerSlot, setAdsenseBannerSlot] = useState('');
  const [adsenseModalSlot, setAdsenseModalSlot] = useState('');
  const [customBannerHtml, setCustomBannerHtml] = useState('');
  const [customModalHtml, setCustomModalHtml] = useState('');
  const [savingAds, setSavingAds] = useState(false);
  const [adsSavedMsg, setAdsSavedMsg] = useState('');

  // Planos e Vídeos das Aulas
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [lessonVideos, setLessonVideos] = useState<Record<string, string>>({});
  const [savingPlans, setSavingPlans] = useState(false);
  const [plansSavedMsg, setPlansSavedMsg] = useState('');
  const [savingVideos, setSavingVideos] = useState(false);
  const [videosSavedMsg, setVideosSavedMsg] = useState('');

  useEffect(() => {
    load();
    fetch('/api/affiliate/config', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d.feedbackStats) setFeedbackStats(d.feedbackStats);
        if (typeof d.isOpen === 'boolean') setProgramOpen(d.isOpen);
        if (typeof d.communityOpen === 'boolean') setCommunityOpen(d.communityOpen);
        if (typeof d.tracksOpen === 'boolean') setTracksOpen(d.tracksOpen);
        if (typeof d.salesPopupOpen === 'boolean') setSalesPopupOpen(d.salesPopupOpen);
        if (typeof d.adsEnabled === 'boolean') setAdsEnabled(d.adsEnabled);
        if (typeof d.hideAndroidCheckout === 'boolean') setHideAndroidCheckout(d.hideAndroidCheckout);
        if (typeof d.googleLoginEnabled === 'boolean') setGoogleLoginEnabled(d.googleLoginEnabled);
        if (typeof d.supportEmail === 'string' && d.supportEmail.trim()) setSupportEmail(d.supportEmail.trim());
        if (Array.isArray(d.banners)) setBanners(d.banners);
        if (Array.isArray(d.notifications)) setNotifications(d.notifications);
        if (d.adsProvider === 'custom' || d.adsProvider === 'adsense') setAdsProvider(d.adsProvider);
        if (typeof d.adsenseClientId === 'string') setAdsenseClientId(d.adsenseClientId);
        if (typeof d.adsenseBannerSlot === 'string') setAdsenseBannerSlot(d.adsenseBannerSlot);
        if (typeof d.adsenseModalSlot === 'string') setAdsenseModalSlot(d.adsenseModalSlot);
        if (typeof d.customBannerHtml === 'string') setCustomBannerHtml(d.customBannerHtml);
        if (typeof d.customModalHtml === 'string') setCustomModalHtml(d.customModalHtml);
        if (Array.isArray(d.plans) && d.plans.length > 0) setPlans(d.plans);
        if (d.lessonVideos && typeof d.lessonVideos === 'object') setLessonVideos(d.lessonVideos);
      })
      .catch(() => {});
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/affiliates');
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error ?? 'Erro ao carregar');
        return;
      }
      const realAffiliates = (data?.affiliates ?? []).filter(
        (a: Affiliate) => a.clerk_user_id !== '__SYSTEM_CONFIG__'
      );
      setAffiliates(realAffiliates);
      setStats(data?.stats ?? null);
    } catch (err: any) {
      setError(err?.message ?? 'Erro ao carregar');
    } finally {
      setLoading(false);
    }
  }

  async function uploadImageFile(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/admin/upload-banner', {
      method: 'POST',
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.url) {
      throw new Error(data?.error || 'Falha ao enviar imagem.');
    }
    return data.url as string;
  }

  async function handleBannerFileUpload(index: number, file?: File | null) {
    if (!file) return;
    setBannerUploadError('');
    setUploadingBannerIdx(index);
    try {
      const url = await uploadImageFile(file);
      handleBannerChange(index, 'imageUrl', url);
    } catch (err: any) {
      setBannerUploadError(err?.message || 'Erro ao subir imagem do banner.');
    } finally {
      setUploadingBannerIdx(null);
    }
  }

  async function handleNotifFileUpload(file?: File | null) {
    if (!file) return;
    setNotifSavedMsg('');
    setUploadingNotifImg(true);
    try {
      const url = await uploadImageFile(file);
      setNotifImageUrl(url);
    } catch (err: any) {
      setNotifSavedMsg(`❌ ${err?.message || 'Erro ao subir imagem.'}`);
    } finally {
      setUploadingNotifImg(false);
    }
  }

  async function saveGlobalConfig(overrides: {
    isOpen?: boolean;
    communityOpen?: boolean;
    tracksOpen?: boolean;
    salesPopupOpen?: boolean;
    hideAndroidCheckout?: boolean;
    googleLoginEnabled?: boolean;
    supportEmail?: string;
    banners?: BannerItem[];
    notifications?: AppNotification[];
    adsEnabled?: boolean;
    adsProvider?: 'adsense' | 'custom';
    adsenseClientId?: string;
    adsenseBannerSlot?: string;
    adsenseModalSlot?: string;
    customBannerHtml?: string;
    customModalHtml?: string;
    plans?: PlanItem[];
    lessonVideos?: Record<string, string>;
  }) {
    const payload = {
      isOpen: overrides.isOpen ?? programOpen,
      communityOpen: overrides.communityOpen ?? communityOpen,
      tracksOpen: overrides.tracksOpen ?? tracksOpen,
      salesPopupOpen: overrides.salesPopupOpen ?? salesPopupOpen,
      hideAndroidCheckout: overrides.hideAndroidCheckout ?? hideAndroidCheckout,
      googleLoginEnabled: overrides.googleLoginEnabled ?? googleLoginEnabled,
      supportEmail: overrides.supportEmail ?? supportEmail,
      banners: overrides.banners ?? banners,
      notifications: overrides.notifications ?? notifications,
      adsEnabled: overrides.adsEnabled ?? adsEnabled,
      adsProvider: overrides.adsProvider ?? adsProvider,
      adsenseClientId: overrides.adsenseClientId ?? adsenseClientId,
      adsenseBannerSlot: overrides.adsenseBannerSlot ?? adsenseBannerSlot,
      adsenseModalSlot: overrides.adsenseModalSlot ?? adsenseModalSlot,
      customBannerHtml: overrides.customBannerHtml ?? customBannerHtml,
      customModalHtml: overrides.customModalHtml ?? customModalHtml,
      plans: overrides.plans ?? plans,
      lessonVideos: overrides.lessonVideos ?? lessonVideos,
    };
    const res = await fetch('/api/affiliate/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return res.ok;
  }

  async function handleToggleSwitch(
    type: 'affiliates' | 'community' | 'tracks' | 'salesPopup' | 'ads' | 'androidCheckout' | 'googleLogin'
  ) {
    setTogglingKey(type);
    try {
      if (type === 'affiliates') {
        const next = !programOpen;
        if (await saveGlobalConfig({ isOpen: next })) setProgramOpen(next);
      } else if (type === 'community') {
        const next = !communityOpen;
        if (await saveGlobalConfig({ communityOpen: next })) setCommunityOpen(next);
      } else if (type === 'tracks') {
        const next = !tracksOpen;
        if (await saveGlobalConfig({ tracksOpen: next })) setTracksOpen(next);
      } else if (type === 'salesPopup') {
        const next = !salesPopupOpen;
        if (await saveGlobalConfig({ salesPopupOpen: next })) setSalesPopupOpen(next);
      } else if (type === 'ads') {
        const next = !adsEnabled;
        if (await saveGlobalConfig({ adsEnabled: next })) setAdsEnabled(next);
      } else if (type === 'androidCheckout') {
        const next = !hideAndroidCheckout;
        if (await saveGlobalConfig({ hideAndroidCheckout: next })) setHideAndroidCheckout(next);
      } else if (type === 'googleLogin') {
        const next = !googleLoginEnabled;
        if (await saveGlobalConfig({ googleLoginEnabled: next })) setGoogleLoginEnabled(next);
      }
    } finally {
      setTogglingKey(null);
    }
  }

  async function handleSaveSupportEmail() {
    if (!supportEmail.trim()) return;
    setSavingEmail(true);
    setEmailSavedMsg('');
    try {
      if (await saveGlobalConfig({ supportEmail: supportEmail.trim() })) {
        setEmailSavedMsg('✅ E-mail de suporte atualizado em todo o site e app!');
        setTimeout(() => setEmailSavedMsg(''), 4000);
      } else {
        setEmailSavedMsg('❌ Erro ao salvar o e-mail de suporte.');
      }
    } finally {
      setSavingEmail(false);
    }
  }

  async function handlePublishNotification(e: React.FormEvent) {
    e.preventDefault();
    if (!notifTitle.trim() || !notifMessage.trim()) return;
    setSavingNotif(true);
    setNotifSavedMsg('');

    const newNotif: AppNotification = {
      id: `notif_${Date.now()}`,
      title: notifTitle.trim(),
      message: notifMessage.trim(),
      imageUrl: notifImageUrl.trim() || undefined,
      linkUrl: notifLinkUrl.trim() || undefined,
      linkLabel: notifLinkLabel.trim() || 'Conferir Agora',
      showPopup: notifShowPopup,
      createdAt: new Date().toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const nextList = [newNotif, ...notifications].slice(0, 15);
    try {
      if (await saveGlobalConfig({ notifications: nextList })) {
        setNotifications(nextList);
        setNotifTitle('');
        setNotifMessage('');
        setNotifImageUrl('');
        setNotifLinkUrl('');
        setNotifLinkLabel('Conferir Agora');
        setNotifSavedMsg('✅ Notificação publicada! Os usuários já receberão no sininho e pop-up.');
        setTimeout(() => setNotifSavedMsg(''), 4500);
      } else {
        setNotifSavedMsg('❌ Erro ao publicar notificação.');
      }
    } finally {
      setSavingNotif(false);
    }
  }

  async function handleDeleteNotification(id: string) {
    const nextList = notifications.filter((n) => n.id !== id);
    if (await saveGlobalConfig({ notifications: nextList })) {
      setNotifications(nextList);
    }
  }

  function handleAddBanner() {
    const newBanner: BannerItem = {
      id: `banner_${Date.now()}`,
      imageUrl: '',
      title: '',
      subtitle: '',
      linkUrl: '',
      hideOnAndroid: false,
      active: true,
    };
    setBanners((prev) => [...prev, newBanner]);
  }

  function handleBannerChange(index: number, field: keyof BannerItem, value: any) {
    setBanners((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function handleRemoveBanner(index: number) {
    setBanners((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSaveBanners() {
    setSavingBanners(true);
    setBannersSavedMsg('');
    try {
      if (await saveGlobalConfig({ banners })) {
        setBannersSavedMsg('✅ Carrossel de banners atualizado na Home!');
        setTimeout(() => setBannersSavedMsg(''), 4000);
      } else {
        setBannersSavedMsg('❌ Erro ao salvar banners.');
      }
    } finally {
      setSavingBanners(false);
    }
  }

  async function handleSaveAdsConfig() {
    setSavingAds(true);
    setAdsSavedMsg('');
    try {
      if (
        await saveGlobalConfig({
          adsProvider,
          adsenseClientId,
          adsenseBannerSlot,
          adsenseModalSlot,
          customBannerHtml,
          customModalHtml,
        })
      ) {
        setAdsSavedMsg('✅ Configurações de Monetização e Anúncios salvas no site!');
        setTimeout(() => setAdsSavedMsg(''), 4000);
      } else {
        setAdsSavedMsg('❌ Erro ao salvar configurações de anúncios.');
      }
    } finally {
      setSavingAds(false);
    }
  }

  function handlePlanFieldChange(index: number, field: keyof PlanItem, value: any) {
    setPlans((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function handleAddPlan() {
    const newPlan: PlanItem = {
      id: `plan_${Date.now()}`,
      name: 'Novo Plano VIP',
      badge: 'OFERTA ESPECIAL',
      price: 'R$ 97,90',
      period: '/trimestre',
      checkoutUrl: plans[0]?.checkoutUrl || 'https://pay.cakto.com.br/seu-link',
      benefits: [
        'Conversas ilimitadas com a Lilith',
        'Análise de conversas e detecção de red flags',
        'Módulo de Reconquista e reversão de crise',
        'Acesso a todas as ferramentas e trilhas',
      ],
      buttonText: 'Desbloquear Acesso Premium Ilimitado',
    };
    setPlans((prev) => [...prev, newPlan]);
  }

  function handleRemovePlan(index: number) {
    if (plans.length <= 1) {
      alert('Você precisa manter pelo menos 1 plano ativo.');
      return;
    }
    setPlans((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSavePlans() {
    setSavingPlans(true);
    setPlansSavedMsg('');
    try {
      if (await saveGlobalConfig({ plans })) {
        setPlansSavedMsg('✅ Planos e links da Cakto salvos no site!');
        setTimeout(() => setPlansSavedMsg(''), 4000);
      } else {
        setPlansSavedMsg('❌ Erro ao salvar alterações.');
      }
    } finally {
      setSavingPlans(false);
    }
  }

  async function handleSaveVideos() {
    setSavingVideos(true);
    setVideosSavedMsg('');
    try {
      if (await saveGlobalConfig({ lessonVideos })) {
        setVideosSavedMsg('✅ Links de vídeo das aulas atualizados com sucesso!');
        setTimeout(() => setVideosSavedMsg(''), 4000);
      } else {
        setVideosSavedMsg('❌ Erro ao salvar vídeos.');
      }
    } finally {
      setSavingVideos(false);
    }
  }

  async function handleAction(aff: Affiliate, action: 'approve_pending' | 'reject_pending' | 'toggle_active') {
    if (!aff?.id) return;
    setUpdatingId(aff.id);
    try {
      const payload =
        action === 'toggle_active'
          ? { rowId: aff.id, is_active: !aff.is_active }
          : { rowId: aff.id, action, rawLink: aff.cakto_affiliate_link };

      const res = await fetch('/api/admin/affiliates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok) {
        setAffiliates((prev) =>
          prev.map((a) =>
            a.id === aff.id
              ? {
                  ...a,
                  is_active: typeof data.is_active === 'boolean' ? data.is_active : a.is_active,
                  cakto_affiliate_link:
                    typeof data.cakto_affiliate_link === 'string'
                      ? data.cakto_affiliate_link
                      : a.cakto_affiliate_link,
                }
              : a
          )
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] text-rose-600 dark:text-rose-300">
        <Spinner className="w-8 h-8" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-20">
        <p className="text-red-500 dark:text-red-400">{error}</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-serif font-bold text-stone-800 dark:text-stone-50 mb-2 flex items-center gap-3">
        <span>🛡️</span> Painel do Administrador
      </h1>
      <p className="text-stone-500 dark:text-stone-300 mb-6">
        Controle geral da plataforma: modo Play Store, login Google, notificações próprias, carrossel de banners com upload direto, anúncios, planos e afiliados.
      </p>

      {/* CENTRAL DE 7 ALAVANCAS GLOBAIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 mb-8">
        {/* Alavanca 1: Ocultar Vendas/Cakto no App Android */}
        <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-sm border border-amber-400/30 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${hideAndroidCheckout ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
              <h2 className="font-bold text-stone-800 dark:text-stone-100 text-xs sm:text-sm">
                Cakto Android: {hideAndroidCheckout ? 'OCULTO' : 'VISÍVEL'}
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              Oculta Planos, Cakto e pop-ups de venda <strong>apenas no App Android</strong> (Modo Revisão Play Store). A Web não é afetada.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSwitch('androidCheckout')}
            disabled={togglingKey === 'androidCheckout'}
            className={`w-full py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${
              hideAndroidCheckout
                ? 'bg-amber-500 hover:bg-amber-600 text-stone-950'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {togglingKey === 'androidCheckout'
              ? 'Salvando...'
              : hideAndroidCheckout
              ? '🔒 Liberar Vendas no Android'
              : '🟢 Ocultar Vendas no Android'}
          </button>
        </div>

        {/* Alavanca 2: Login Google / Gmail */}
        <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-sm border border-stone-200 dark:border-white/10 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${googleLoginEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
              <h2 className="font-bold text-stone-800 dark:text-stone-100 text-xs sm:text-sm">
                Login Google: {googleLoginEnabled ? 'ATIVO' : 'OCULTO'}
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              Ativa ou oculta o botão &ldquo;Continuar com Google&rdquo; nas telas de Login e Cadastro (Web e App Android).
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSwitch('googleLogin')}
            disabled={togglingKey === 'googleLogin'}
            className={`w-full py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${
              googleLoginEnabled ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-stone-700 hover:bg-stone-600 text-white'
            }`}
          >
            {togglingKey === 'googleLogin' ? 'Salvando...' : googleLoginEnabled ? '🟢 Ocultar Login Google' : '⚪ Ativar Login Google'}
          </button>
        </div>

        {/* Alavanca 3: Anúncios & Bônus Free */}
        <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-sm border border-stone-200 dark:border-white/10 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${adsEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
              <h2 className="font-bold text-stone-800 dark:text-stone-100 text-xs sm:text-sm">
                Anúncios Free: {adsEnabled ? 'ATIVO' : 'OFF'}
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              Ativa banners e o botão de assistir anúncio nos chats para ganhar mais mensagens.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSwitch('ads')}
            disabled={togglingKey === 'ads'}
            className={`w-full py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${
              adsEnabled ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-stone-700 hover:bg-stone-600 text-white'
            }`}
          >
            {togglingKey === 'ads' ? 'Salvando...' : adsEnabled ? '🟢 Desativar Ads' : '⚪ Ativar Ads'}
          </button>
        </div>

        {/* Alavanca 4: Aulas & Trilhas */}
        <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-sm border border-stone-200 dark:border-white/10 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${tracksOpen ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
              <h2 className="font-bold text-stone-800 dark:text-stone-100 text-xs sm:text-sm">
                Aulas & Trilhas: {tracksOpen ? 'ATIVO' : 'OCULTO'}
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              Exibe ou oculta a seção de Aulas/Cursos na Home e no menu superior até seus vídeos ficarem prontos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSwitch('tracks')}
            disabled={togglingKey === 'tracks'}
            className={`w-full py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${
              tracksOpen ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-stone-700 hover:bg-stone-600 text-white'
            }`}
          >
            {togglingKey === 'tracks' ? 'Salvando...' : tracksOpen ? '🟢 Ocultar Aulas' : '⚪ Liberar Aulas'}
          </button>
        </div>

        {/* Alavanca 5: Afiliados */}
        <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-sm border border-stone-200 dark:border-white/10 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${programOpen ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              <h2 className="font-bold text-stone-800 dark:text-stone-100 text-xs sm:text-sm">
                Afiliados: {programOpen ? 'ABERTO' : 'FECHADO'}
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              Exibe ou oculta o menu &ldquo;Afiliados&rdquo; e controla a entrada de novos parceiros.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSwitch('affiliates')}
            disabled={togglingKey === 'affiliates'}
            className={`w-full py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${
              programOpen ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-stone-800 dark:bg-rose-700 text-white'
            }`}
          >
            {togglingKey === 'affiliates' ? 'Salvando...' : programOpen ? '🟢 Fechar Vagas' : '🔴 Abrir Vagas'}
          </button>
        </div>

        {/* Alavanca 6: Comunidade Anônima */}
        <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-sm border border-stone-200 dark:border-white/10 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${communityOpen ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
              <h2 className="font-bold text-stone-800 dark:text-stone-100 text-xs sm:text-sm">
                Comunidade: {communityOpen ? 'ATIVO' : 'OCULTO'}
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              Ative quando tiver volume de usuários para liberar o mural &ldquo;Comunidade&rdquo; no topo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSwitch('community')}
            disabled={togglingKey === 'community'}
            className={`w-full py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${
              communityOpen ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-stone-700 hover:bg-stone-600 text-white'
            }`}
          >
            {togglingKey === 'community' ? 'Salvando...' : communityOpen ? '🟢 Ocultar Mural' : '⚪ Ativar Mural'}
          </button>
        </div>

        {/* Alavanca 7: Pop-up de Notificações de Compra */}
        <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-sm border border-stone-200 dark:border-white/10 p-4 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${salesPopupOpen ? 'bg-emerald-500 animate-pulse' : 'bg-stone-400'}`} />
              <h2 className="font-bold text-stone-800 dark:text-stone-100 text-xs sm:text-sm">
                Pop-up Vendas: {salesPopupOpen ? 'ATIVO' : 'OCULTO'}
              </h2>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
              Mostra notificações de compra (160 nomes) para visitantes no modo Free.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleToggleSwitch('salesPopup')}
            disabled={togglingKey === 'salesPopup'}
            className={`w-full py-2 rounded-xl font-bold text-[11px] uppercase tracking-wider transition-all ${
              salesPopupOpen ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-stone-700 hover:bg-stone-600 text-white'
            }`}
          >
            {togglingKey === 'salesPopup' ? 'Salvando...' : salesPopupOpen ? '🟢 Ocultar Pop-up' : '⚪ Ativar Pop-up'}
          </button>
        </div>
      </div>

      {/* E-MAIL OFICIAL DE SUPORTE (GLOBAL) */}
      <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-md border border-stone-200 dark:border-white/10 p-6 mb-10">
        <div className="pb-4 mb-4 border-b border-stone-100 dark:border-white/10">
          <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
            <span>📧</span> E-mail Oficial de Suporte (Rodapé, Contato, Privacidade & Exclusão de Conta)
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Altere aqui quando criar o e-mail oficial. Ao salvar, o novo endereço aparece automaticamente em todo o site e app.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="email"
            placeholder="Ex: suportelilithlove@gmail.com"
            value={supportEmail}
            onChange={(e) => setSupportEmail(e.target.value)}
            className="flex-1 rounded-xl px-4 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 text-sm text-stone-800 dark:text-stone-100 font-mono"
          />
          <button
            type="button"
            onClick={handleSaveSupportEmail}
            disabled={savingEmail || !supportEmail.trim()}
            className="px-6 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-rose-700 dark:hover:bg-rose-600 text-white font-bold text-xs sm:text-sm shadow transition-all disabled:opacity-50 shrink-0"
          >
            {savingEmail ? 'Salvando...' : '💾 Salvar E-mail'}
          </button>
        </div>

        {emailSavedMsg && (
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-3">
            {emailSavedMsg}
          </p>
        )}
      </div>

      {/* GERENCIADOR DO CARROSSEL DE BANNERS DA HOME (COM UPLOAD DIRETO) */}
      <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-md border border-stone-200 dark:border-white/10 p-6 mb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-stone-100 dark:border-white/10">
          <div>
            <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
              <span>🖼️</span> Carrossel de Banners (Home Logada)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Suba a imagem direto do PC ou celular (recomendado formato horizontal, ex.: 1200×480 px) e clique em salvar. Se não houver nenhum ativo, o carrossel fica invisível na Home.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddBanner}
            className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold shrink-0 transition-colors"
          >
            + Adicionar Banner
          </button>
        </div>

        {bannerUploadError && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300">
            ❌ {bannerUploadError}
          </div>
        )}

        {banners.length === 0 ? (
          <p className="text-xs text-stone-400 text-center py-6">
            Nenhum banner cadastrado ainda. Clique em &ldquo;+ Adicionar Banner&rdquo; para criar o primeiro.
          </p>
        ) : (
          <div className="space-y-4">
            {banners.map((banner, idx) => (
              <div
                key={banner.id || idx}
                className="p-4 rounded-2xl bg-stone-50/80 dark:bg-[#140a0f]/60 border border-stone-200 dark:border-white/10 space-y-3 text-xs sm:text-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    Banner #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveBanner(idx)}
                    className="text-xs font-semibold text-red-500 hover:underline"
                  >
                    🗑️ Remover
                  </button>
                </div>

                {/* PRÉ-VISUALIZAÇÃO + UPLOAD DIRETO */}
                <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                  <div className="w-full sm:w-52 aspect-[16/7] rounded-xl overflow-hidden bg-black/40 border border-white/10 flex items-center justify-center shrink-0">
                    {banner.imageUrl ? (
                      <img
                        src={banner.imageUrl}
                        alt={`Banner ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] text-stone-500">Sem imagem</span>
                    )}
                  </div>

                  <div className="flex-1 w-full space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer transition-colors">
                        <span>{uploadingBannerIdx === idx ? '⏳ Enviando...' : '📤 Enviar Imagem'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          disabled={uploadingBannerIdx === idx}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            handleBannerFileUpload(idx, f);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[11px] text-stone-400">
                        JPG, PNG ou WEBP (até 5 MB)
                      </span>
                    </div>

                    <input
                      type="url"
                      placeholder="Ou cole uma URL direta de imagem..."
                      value={banner.imageUrl}
                      onChange={(e) => handleBannerChange(idx, 'imageUrl', e.target.value)}
                      className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Link ao Clicar (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="/chat/reconquista ou https://..."
                      value={banner.linkUrl || ''}
                      onChange={(e) => handleBannerChange(idx, 'linkUrl', e.target.value)}
                      className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Título sobre o Banner (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Deixe vazio se a arte já tiver texto"
                      value={banner.title || ''}
                      onChange={(e) => handleBannerChange(idx, 'title', e.target.value)}
                      className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Subtítulo (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Texto curto complementar..."
                      value={banner.subtitle || ''}
                      onChange={(e) => handleBannerChange(idx, 'subtitle', e.target.value)}
                      className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={banner.active}
                      onChange={(e) => handleBannerChange(idx, 'active', e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    <span className="font-semibold text-stone-700 dark:text-stone-200">
                      Banner Ativo
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(banner.hideOnAndroid)}
                      onChange={(e) => handleBannerChange(idx, 'hideOnAndroid', e.target.checked)}
                      className="w-4 h-4 accent-amber-500"
                    />
                    <span className="text-stone-600 dark:text-stone-300">
                      Ocultar no App Android (use se apontar para checkout externo)
                    </span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSaveBanners}
            disabled={savingBanners || uploadingBannerIdx !== null}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-rose-700 dark:hover:bg-rose-600 text-white font-bold text-xs sm:text-sm shadow transition-all disabled:opacity-50"
          >
            {savingBanners ? 'Salvando...' : '💾 Salvar Carrossel de Banners'}
          </button>
          {bannersSavedMsg && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {bannersSavedMsg}
            </span>
          )}
        </div>
      </div>

      {/* CENTRAL DE NOTIFICAÇÕES PRÓPRIA (SEM ONESIGNAL) */}
      <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-md border border-stone-200 dark:border-white/10 p-6 mb-10">
        <div className="pb-4 mb-5 border-b border-stone-100 dark:border-white/10">
          <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
            <span>🔔</span> Central de Notificações Própria (Sininho + Pop-up com Logo)
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
            Envie novidades, atualizações ou avisos diretamente para os usuários sem depender de OneSignal.
          </p>
        </div>

        <form onSubmit={handlePublishNotification} className="space-y-4 text-xs sm:text-sm mb-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Título da Notificação *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Novo Módulo de Reconquista Liberado!"
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Imagem / Banner (opcional — envie ou cole URL)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  placeholder="https://.../imagem.jpg"
                  value={notifImageUrl}
                  onChange={(e) => setNotifImageUrl(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl px-3 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 font-mono text-xs"
                />
                <label className="px-3 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer shrink-0 transition-colors">
                  <span>{uploadingNotifImg ? '⏳' : '📤 Subir'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={uploadingNotifImg}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      handleNotifFileUpload(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
              Mensagem *
            </label>
            <textarea
              rows={3}
              required
              placeholder="Escreva a novidade ou aviso que aparecerá para os usuários..."
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Link de Destino ao Clicar (opcional)
              </label>
              <input
                type="text"
                placeholder="/chat/reconquista ou https://..."
                value={notifLinkUrl}
                onChange={(e) => setNotifLinkUrl(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Texto do Botão (opcional)
              </label>
              <input
                type="text"
                placeholder="Conferir Agora"
                value={notifLinkLabel}
                onChange={(e) => setNotifLinkLabel(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={notifShowPopup}
              onChange={(e) => setNotifShowPopup(e.target.checked)}
              className="w-4 h-4 accent-rose-600 rounded"
            />
            <span className="text-xs text-stone-600 dark:text-stone-300">
              Abrir automaticamente em <strong>Pop-up com a Logo da LilithLove</strong> na próxima vez que o usuário abrir o app/site.
            </span>
          </label>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="submit"
              disabled={savingNotif || uploadingNotifImg}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs sm:text-sm shadow transition-all disabled:opacity-50"
            >
              {savingNotif ? 'Publicando...' : '🚀 Disparar Notificação Agora'}
            </button>
            {notifSavedMsg && (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                {notifSavedMsg}
              </span>
            )}
          </div>
        </form>

        {/* Lista de Notificações Ativas */}
        {notifications.length > 0 && (
          <div className="pt-4 border-t border-stone-100 dark:border-white/10 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Notificações enviadas ({notifications.length})
            </p>
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#140a0f]/70 border border-stone-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {n.imageUrl && (
                    <img
                      src={n.imageUrl}
                      alt={n.title}
                      className="w-14 h-14 rounded-lg object-cover shrink-0 border border-white/10"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-100">
                        {n.title}
                      </p>
                      <span className="text-[10px] text-stone-400">{n.createdAt}</span>
                      {n.showPopup && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 dark:text-rose-300">
                          Pop-up ON
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-300 line-clamp-2 mt-0.5">
                      {n.message}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteNotification(n.id)}
                  className="text-xs font-semibold text-red-500 hover:underline shrink-0 self-end sm:self-center"
                >
                  🗑️ Remover
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CENTRAL DE MONETIZAÇÃO & ANÚNCIOS (ADSENSE / MONETAG / ADSTERRA) */}
      <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-md border border-stone-200 dark:border-white/10 p-6 mb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-stone-100 dark:border-white/10">
          <div>
            <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
              <span>📢</span> Central de Monetização & Códigos de Anúncios (Modo Free)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Controle do provedor de anúncios Web (AdSense, Monetag, Adsterra ou HTML customizado).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAdsProvider('adsense')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                adsProvider === 'adsense'
                  ? 'bg-rose-700 text-white shadow'
                  : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300'
              }`}
            >
              Google AdSense
            </button>
            <button
              type="button"
              onClick={() => setAdsProvider('custom')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                adsProvider === 'custom'
                  ? 'bg-rose-700 text-white shadow'
                  : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300'
              }`}
            >
              Monetag / Adsterra / HTML
            </button>
          </div>
        </div>

        {adsProvider === 'adsense' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                ID do Cliente AdSense (ca-pub-...)
              </label>
              <input
                type="text"
                placeholder="ca-pub-1234567890123456"
                value={adsenseClientId}
                onChange={(e) => setAdsenseClientId(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                ID do Bloco (Slot) — Banner Horizontal
              </label>
              <input
                type="text"
                placeholder="Ex: 1122334455"
                value={adsenseBannerSlot}
                onChange={(e) => setAdsenseBannerSlot(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                ID do Bloco (Slot) — Modal 10s (Nos Chats)
              </label>
              <input
                type="text"
                placeholder="Ex: 9988776655"
                value={adsenseModalSlot}
                onChange={(e) => setAdsenseModalSlot(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 font-mono text-xs"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Código HTML / Script — Banner Horizontal (Home & Trilhas)
              </label>
              <textarea
                rows={4}
                placeholder="Cole aqui o código <script> ou <iframe> do banner da Monetag / Adsterra..."
                value={customBannerHtml}
                onChange={(e) => setCustomBannerHtml(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                Código HTML / Script — Modal 10 Segundos (Nos Chats)
              </label>
              <textarea
                rows={4}
                placeholder="Cole aqui o código <script>, <iframe> ou banner 300x250 que aparece durante os 10s no chat..."
                value={customModalHtml}
                onChange={(e) => setCustomModalHtml(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-stone-50 dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 font-mono text-xs"
              />
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSaveAdsConfig}
            disabled={savingAds}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-rose-700 dark:hover:bg-rose-600 text-white font-bold text-xs sm:text-sm shadow transition-all disabled:opacity-50"
          >
            {savingAds ? 'Salvando...' : '💾 Salvar Configuração de Anúncios'}
          </button>
          {adsSavedMsg && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {adsSavedMsg}
            </span>
          )}
        </div>
      </div>

      {/* GERENCIADOR DE VÍDEOS DAS AULAS (/TRILHAS) */}
      <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-md border border-stone-200 dark:border-white/10 p-6 mb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-stone-100 dark:border-white/10">
          <div>
            <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
              <span>🎬</span> Vídeos das Aulas (Academia & Trilhas)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Você pode ir colando os links <code className="font-mono">.mp4</code> ou Vimeo aqui sem pressa. Enquanto a alavanca <strong>Aulas & Trilhas</strong> acima estiver <strong>OCULTO</strong>, os usuários não verão essa área.
            </p>
          </div>
          <span
            className={`text-[11px] font-bold px-3 py-1 rounded-full shrink-0 ${
              tracksOpen
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-400'
            }`}
          >
            Status atual: {tracksOpen ? 'Visível no Site' : 'Oculto para Usuários'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ADMIN_LESSONS_LIST.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 block">
                {item.track}
              </span>
              <label className="block text-xs font-semibold text-stone-800 dark:text-stone-100 mb-2">
                {item.title}
              </label>
              <input
                type="url"
                placeholder="https://.../aula01.mp4 ou https://player.vimeo.com/video/..."
                value={lessonVideos[item.id] || ''}
                onChange={(e) =>
                  setLessonVideos((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                className="w-full rounded-lg px-3 py-2 bg-white dark:bg-[#140a0f] border border-stone-200 dark:border-white/15 text-xs font-mono text-stone-800 dark:text-stone-100"
              />
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSaveVideos}
            disabled={savingVideos}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 dark:bg-rose-700 dark:hover:bg-rose-600 text-white font-bold text-xs sm:text-sm shadow transition-all disabled:opacity-50"
          >
            {savingVideos ? 'Salvando...' : '💾 Salvar Links dos Vídeos'}
          </button>
          {videosSavedMsg && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {videosSavedMsg}
            </span>
          )}
        </div>
      </div>

      {/* GERENCIADOR DE PLANOS, PREÇOS E LINK OFICIAL DA CAKTO */}
      <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-md border border-stone-200 dark:border-white/10 p-6 mb-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-6 border-b border-stone-100 dark:border-white/10">
          <div>
            <h2 className="text-lg font-bold text-stone-800 dark:text-stone-100 flex items-center gap-2">
              <span>💳</span> Planos, Preços e Seu Link Oficial da Cakto (Vendas Diretas)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
              Configure o link da Cakto para clientes sem indicação, edite o valor, benefícios ou adicione novos planos.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddPlan}
            className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-800 dark:text-stone-100 text-xs font-bold shrink-0 transition-colors"
          >
            + Adicionar Novo Plano
          </button>
        </div>

        <div className="space-y-6">
          {plans.map((plan, idx) => (
            <div
              key={plan.id || idx}
              className="p-5 rounded-2xl bg-stone-50/80 dark:bg-[#140a0f]/60 border border-stone-200 dark:border-rose-400/20 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-widest text-rose-600 dark:text-rose-400">
                  Plano #{idx + 1} — {plan.name}
                </span>
                {plans.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemovePlan(idx)}
                    className="text-xs font-semibold text-red-500 hover:underline"
                  >
                    🗑️ Remover Plano
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs sm:text-sm">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Nome do Plano
                  </label>
                  <input
                    type="text"
                    value={plan.name}
                    onChange={(e) => handlePlanFieldChange(idx, 'name', e.target.value)}
                    className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Selo de Destaque
                  </label>
                  <input
                    type="text"
                    value={plan.badge}
                    onChange={(e) => handlePlanFieldChange(idx, 'badge', e.target.value)}
                    className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Valor Exibido
                  </label>
                  <input
                    type="text"
                    value={plan.price}
                    onChange={(e) => handlePlanFieldChange(idx, 'price', e.target.value)}
                    className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100 font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Período
                  </label>
                  <input
                    type="text"
                    value={plan.period}
                    onChange={(e) => handlePlanFieldChange(idx, 'period', e.target.value)}
                    className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    🔗 Seu Link Oficial da Cakto (Para clientes sem indicação)
                  </label>
                  <input
                    type="url"
                    value={plan.checkoutUrl}
                    onChange={(e) => handlePlanFieldChange(idx, 'checkoutUrl', e.target.value)}
                    className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100 font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Texto do Botão de Compra
                  </label>
                  <input
                    type="text"
                    value={plan.buttonText}
                    onChange={(e) => handlePlanFieldChange(idx, 'buttonText', e.target.value)}
                    className="w-full rounded-xl px-3 py-2 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="text-xs sm:text-sm">
                <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Lista de Benefícios (1 por linha)
                </label>
                <textarea
                  rows={5}
                  value={(plan.benefits || []).join('\n')}
                  onChange={(e) =>
                    handlePlanFieldChange(
                      idx,
                      'benefits',
                      e.target.value.split('\n').filter((line) => line.trim() !== '')
                    )
                  }
                  className="w-full rounded-xl px-3.5 py-2.5 bg-white dark:bg-white/5 border border-stone-200 dark:border-white/15 text-stone-800 dark:text-stone-100 leading-relaxed"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleSavePlans}
            disabled={savingPlans}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs sm:text-sm shadow transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {savingPlans ? <Spinner className="w-4 h-4" /> : <span>💾</span>}
            <span>Salvar Planos e Link Oficial da Cakto</span>
          </button>

          {plansSavedMsg && (
            <span className="text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {plansSavedMsg}
            </span>
          )}
        </div>
      </div>

      {/* Estatísticas gerais */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <StatCard
          label="Assinantes Premium"
          value={stats?.totalPremium ?? 0}
          tint="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
        />
        <StatCard
          label="Afiliados ativos"
          value={affiliates.filter((a) => a.is_active).length}
          tint="bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
        />
        <StatCard
          label="Total de afiliados"
          value={affiliates.length}
          tint="bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
        />
        <StatCard
          label="Indicações somadas"
          value={stats?.totalReferrals ?? 0}
          tint="bg-stone-100 text-stone-700 dark:bg-white/10 dark:text-stone-200"
        />
      </div>

      {/* Lista de afiliados */}
      <div className="bg-white dark:bg-white/[0.05] rounded-2xl shadow-md dark:border dark:border-white/10 overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-100 dark:border-white/10">
          <h2 className="font-semibold text-stone-700 dark:text-stone-100">
            Afiliados cadastrados ({affiliates.length})
          </h2>
          <p className="text-xs text-stone-400 dark:text-stone-400 mt-1">
            Links enviados ficam em análise até você aprovar. Se um afiliado trocar o link, o antigo continua ativo até você aprovar o novo.
          </p>
        </div>

        {affiliates.length === 0 ? (
          <div className="px-6 py-12 text-center text-stone-400 dark:text-stone-400">
            Nenhum afiliado cadastrado ainda.
          </div>
        ) : (
          <ul className="divide-y divide-stone-100 dark:divide-white/10">
            {affiliates.map((aff) => {
              const { approved, pending } = parseAffiliateLinks(aff.cakto_affiliate_link);
              return (
                <li key={aff.id ?? aff.clerk_user_id} className="px-6 py-5 flex flex-col gap-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                          {aff.email || '(sem e-mail)'}
                        </p>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            pending
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : aff.is_active && approved
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-stone-100 text-stone-500 dark:bg-white/10 dark:text-stone-400'
                          }`}
                        >
                          {pending ? '⏳ Aguardando Aprovação' : aff.is_active && approved ? 'Ativo' : 'Pausado'}
                        </span>
                      </div>

                      {approved ? (
                        <div className="text-xs mt-1">
                          <span className="text-stone-400 dark:text-stone-400 mr-1.5">Link Ativo no Ar:</span>
                          <a
                            href={approved}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 dark:text-emerald-400 hover:underline break-all font-mono font-medium"
                          >
                            {approved}
                          </a>
                        </div>
                      ) : (
                        !pending && <p className="text-xs text-stone-400 font-mono">(sem link aprovado)</p>
                      )}

                      <p className="text-xs text-stone-400 dark:text-stone-400 mt-1">
                        {aff.total_referrals ?? 0} indicações registradas
                      </p>
                    </div>

                    {approved && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleAction(aff, 'toggle_active')}
                          disabled={updatingId === aff.id}
                          className={`text-xs font-semibold px-4 py-2 rounded-lg transition-colors disabled:opacity-50 ${
                            aff.is_active
                              ? 'bg-stone-100 hover:bg-stone-200 text-stone-700 dark:bg-white/10 dark:hover:bg-white/20 dark:text-stone-100'
                              : 'bg-rose-600 hover:bg-rose-700 text-white'
                          }`}
                        >
                          {updatingId === aff.id ? <Spinner className="w-4 h-4" /> : aff.is_active ? 'Pausar Link Atual' : 'Reativar Link'}
                        </button>
                      </div>
                    )}
                  </div>

                  {pending && (
                    <div className="mt-1 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-amber-900 dark:text-amber-300 mb-0.5">
                          {approved
                            ? '⚠️ Solicitação de Troca de Link (O link antigo acima segue valendo até você aprovar este):'
                            : '🆕 Novo Link Enviado para Aprovação:'}
                        </p>
                        <a
                          href={pending}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-mono text-amber-800 dark:text-amber-200 underline break-all"
                        >
                          {pending}
                        </a>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleAction(aff, 'approve_pending')}
                          disabled={updatingId === aff.id}
                          className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50"
                        >
                          ✓ Aprovar Link
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAction(aff, 'reject_pending')}
                          disabled={updatingId === aff.id}
                          className="px-3.5 py-2 rounded-lg bg-stone-200 hover:bg-stone-300 dark:bg-white/10 dark:hover:bg-white/20 text-stone-700 dark:text-stone-200 text-xs font-semibold transition-colors disabled:opacity-50"
                        >
                          ✕ Recusar
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}