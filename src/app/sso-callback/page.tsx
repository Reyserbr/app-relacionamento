"use client";

import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

export default function SSOCallbackPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#140a0f] text-stone-200 px-4">
      <div className="w-8 h-8 rounded-full border-2 border-rose-500 border-t-transparent animate-spin mb-4" />
      <p className="text-sm font-medium">Conectando sua conta Google...</p>
      <AuthenticateWithRedirectCallback />
    </div>
  );
}