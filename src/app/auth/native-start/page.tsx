"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth, useSignIn } from "@clerk/nextjs";

export default function NativeAuthStartPage() {
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { isLoaded: signInLoaded, signIn } = useSignIn();
  const [error, setError] = useState("");
  const startedRef = useRef(false);

  const startGoogleOAuth = async () => {
    if (!signIn) return;
    setError("");
    try {
      await signIn.authenticateWithRedirect({
        strategy: "oauth_google",
        redirectUrl: "/sso-callback",
        redirectUrlComplete: "/auth/native-complete",
      });
    } catch (err: any) {
      setError(err?.errors?.[0]?.message || "Não foi possível iniciar o login com Google.");
    }
  };

  useEffect(() => {
    if (!authLoaded || !signInLoaded || startedRef.current) return;
    startedRef.current = true;

    if (isSignedIn) {
      window.location.replace("/auth/native-complete");
      return;
    }

    startGoogleOAuth();
  }, [authLoaded, signInLoaded, isSignedIn]);

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#140a0f] text-stone-100 px-6 text-center">
      <img
        src="/logo.png"
        alt="LilithLove"
        className="w-14 h-14 object-contain rounded-2xl mb-4"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = "none";
        }}
      />
      <h1 className="text-lg font-serif font-bold mb-2">Abrindo sua conta Google...</h1>
      <p className="text-xs text-stone-400 max-w-xs mb-6">
        Escolha seu e-mail na lista para voltar automaticamente para o LilithLove.
      </p>

      {error ? (
        <div className="space-y-3">
          <p className="text-xs text-rose-400">{error}</p>
          <button
            type="button"
            onClick={startGoogleOAuth}
            className="px-6 py-3 rounded-xl bg-rose-600 text-white text-sm font-bold"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <div className="w-7 h-7 rounded-full border-2 border-rose-500 border-t-transparent animate-spin" />
      )}
    </div>
  );
}