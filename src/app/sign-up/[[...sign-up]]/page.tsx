"use client";

import { useEffect, useState } from "react";
import { SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { isNativeApp } from "@/lib/admob";

export default function SignUpPage() {
  const [nativeMode, setNativeMode] = useState(false);
  const [googleLoginEnabled, setGoogleLoginEnabled] = useState(true);
  const [openingGoogle, setOpeningGoogle] = useState(false);

  useEffect(() => {
    setNativeMode(isNativeApp());

    fetch("/api/affiliate/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((cfg) => {
        if (typeof cfg?.googleLoginEnabled === "boolean") {
          setGoogleLoginEnabled(cfg.googleLoginEnabled);
        }
      })
      .catch(() => {});
  }, []);

  const handleNativeGoogleLogin = async () => {
    setOpeningGoogle(true);
    try {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({
        url: "https://lilithlove.site/auth/native-start",
        presentationStyle: "popover",
      });
    } catch (_) {
      window.location.href = "/auth/native-start";
    } finally {
      setOpeningGoogle(false);
    }
  };

  const hideClerkSocial = nativeMode || !googleLoginEnabled;

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#140a0f] text-stone-100 font-sans px-4 py-6">
      <div className="w-full max-w-md flex flex-col items-center">
        <Link href="/" className="inline-flex items-center gap-2.5 mb-5 group">
          <img
            src="/logo.png"
            alt="LilithLove"
            className="w-9 h-9 object-contain rounded-xl group-hover:scale-105 transition-transform"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          <span className="text-xl font-serif font-bold tracking-tight text-white">
            LilithLove
          </span>
        </Link>

        {nativeMode && googleLoginEnabled && (
          <div className="w-full mb-3">
            <button
              type="button"
              disabled={openingGoogle}
              onClick={handleNativeGoogleLogin}
              className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-stone-100 text-stone-900 font-bold text-sm flex items-center justify-center gap-3 shadow-lg transition-all disabled:opacity-60"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 01-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0012 24z" />
                <path fill="#FBBC05" d="M5.28 14.29A7.22 7.22 0 014.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 000 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z" />
                <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.29 6.61l3.99 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
              </svg>
              <span>{openingGoogle ? "Abrindo contas Google..." : "Continuar com Google"}</span>
            </button>

            <div className="flex items-center gap-3 my-3">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-[11px] text-stone-400">ou cadastre com e-mail</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>
          </div>
        )}

        <SignUp
          routing="path"
          path="/sign-up"
          signInUrl="/sign-in"
          redirectUrl="/"
          afterSignInUrl="/"
          afterSignUpUrl="/"
          appearance={{
            variables: {
              colorPrimary: "#e11d48",
              colorBackground: "#1e1017",
              colorText: "#fafaf9",
              colorTextSecondary: "#d6d3d1",
              colorInputBackground: "#2a1620",
              colorInputText: "#ffffff",
              borderRadius: "1rem",
            },
            elements: {
              rootBox: "w-full flex justify-center",
              card: "bg-[#1e1017] border border-rose-400/20 shadow-2xl rounded-3xl text-stone-100 w-full",
              headerTitle: "text-white font-serif font-bold text-xl",
              headerSubtitle: "text-stone-300 text-xs",
              identityPreviewText: "text-stone-100 font-medium",
              identityPreviewEditButton: "text-rose-400 hover:text-rose-300",
              formHeaderTitle: "text-white font-bold",
              formHeaderSubtitle: "text-stone-300",
              otpCodeFieldInput:
                "bg-[#2a1620] border border-rose-400/40 text-white font-bold text-lg rounded-xl",
              formResendCodeLink: "text-rose-400 hover:text-rose-300 font-semibold",
              alternativeMethodsBlockButton:
                "bg-white/10 border border-white/15 text-stone-100 hover:bg-white/15",
              socialButtonsBlockButton: hideClerkSocial
                ? "hidden"
                : "bg-white/10 border border-white/15 text-stone-100 hover:bg-white/20",
              socialButtonsBlockButtonText: "text-stone-100 font-semibold",
              dividerRow: hideClerkSocial ? "hidden" : "",
              dividerLine: "bg-white/15",
              dividerText: "text-stone-400",
              formFieldLabel: "text-stone-200 font-medium",
              formFieldInput:
                "bg-[#2a1620] border-white/20 text-white placeholder:text-stone-400",
              formButtonPrimary:
                "bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl shadow-lg",
              footerActionText: "text-stone-300",
              footerActionLink: "text-rose-400 hover:text-rose-300 font-bold underline",
            },
          }}
        />

        <Link
          href="/"
          className="mt-5 text-xs font-medium text-stone-400 hover:text-rose-300 transition-colors"
        >
          ← Voltar para o início
        </Link>
      </div>
    </div>
  );
}