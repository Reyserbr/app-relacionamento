"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";

export default function NativeAuthCompletePage() {
  const { isLoaded, isSignedIn } = useAuth();
  const [deepLink, setDeepLink] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      window.location.replace("/auth/native-start");
      return;
    }

    fetch("/api/auth/native-ticket", { method: "POST" })
      .then((r) => r.json())
      .then((data) => {
        if (!data?.token) {
          setError(data?.error || "Erro ao finalizar autenticação.");
          return;
        }
        const url = `lilithlove://auth-callback?ticket=${encodeURIComponent(data.token)}`;
        setDeepLink(url);
        window.location.href = url;
      })
      .catch(() => {
        setError("Falha de conexão ao retornar para o aplicativo.");
      });
  }, [isLoaded, isSignedIn]);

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
      <h1 className="text-lg font-serif font-bold mb-2">Login confirmado!</h1>
      <p className="text-xs text-stone-400 max-w-xs mb-6">
        Retornando para o aplicativo LilithLove...
      </p>

      {error && <p className="text-xs text-rose-400 mb-4">{error}</p>}

      {deepLink ? (
        <a
          href={deepLink}
          className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold shadow-lg"
        >
          Voltar para o LilithLove →
        </a>
      ) : (
        <div className="w-7 h-7 rounded-full border-2 border-rose-500 border-t-transparent animate-spin" />
      )}
    </div>
  );
}