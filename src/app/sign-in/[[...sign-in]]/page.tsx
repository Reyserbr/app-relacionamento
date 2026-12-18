"use client";

import { SignIn } from "@clerk/nextjs";
import Link from "next/link";

export default function SignInPage() {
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

        <SignIn
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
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
              socialButtonsBlockButton:
                "bg-white/10 border border-white/15 text-stone-100 hover:bg-white/20",
              socialButtonsBlockButtonText: "text-stone-100 font-semibold",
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