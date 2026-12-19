"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useSignIn } from "@clerk/nextjs";

export default function NativeAuthFinishPage() {
  const router = useRouter();
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { isLoaded: signInLoaded, signIn, setActive } = useSignIn();
  const [error, setError] = useState("");
  const consumedRef = useRef(false);

  useEffect(() => {
    if (!authLoaded || !signInLoaded || consumedRef.current) return;

    if (isSignedIn) {
      router.replace("/");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const ticket = params.get("ticket");
    if (!ticket || !signIn || !setActive) {
      router.replace("/sign-in");
      return;
    }

    consumedRef.current = true;

    (async () => {
      try {
        const res = await signIn.create({
          strategy: "ticket",
          ticket,
        });

        if (res.status === "complete" && res.createdSessionId) {
          await setActive({ session: res.createdSessionId });
          router.replace("/");
        } else {
          setError("Não foi possível concluir o login automático.");
        }
      } catch (err: any) {
        setError(err?.errors?.[0]?.message || "Link de login expirado. Tente novamente.");
      }
    })();
  }, [authLoaded, signInLoaded, isSignedIn, signIn, setActive, router]);

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#140a0f] text-stone-100 px-6 text-center">
      <div className="w-8 h-8 rounded-full border-2 border-rose-500 border-t-transparent animate-spin mb-4" />
      <p className="text-sm font-medium">Entrando na sua conta...</p>
      {error && (
        <div className="mt-4 space-y-2">
          <p className="text-xs text-rose-400">{error}</p>
          <button
            type="button"
            onClick={() => router.replace("/sign-in")}
            className="px-5 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
          >
            Voltar ao Login
          </button>
        </div>
      )}
    </div>
  );
}