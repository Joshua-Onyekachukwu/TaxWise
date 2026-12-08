"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { z } from "zod";
import { SignInSchema } from "@/lib/schemas";
import AuthSplitLayout from "@/components/Auth/AuthSplitLayout";

const inputClass =
  "w-full h-[52px] rounded-xl bg-[#1f252f] border border-[#2a333e] px-4 text-sm text-white placeholder-[#8b95a7] outline-none transition-all focus:border-[#a585ff] focus:ring-2 focus:ring-[#864ffe]/30";

const SignInForm: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = SignInSchema.safeParse({ email, password });

    if (!result.success) {
      setError(result.error.flatten().fieldErrors.email?.[0] || result.error.flatten().fieldErrors.password?.[0] || '');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }

      router.push("/dashboard"); 
      router.refresh();
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleSocialLogin = async (provider: 'google') => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout tagline="Your taxes, finally under control.">
      <div className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Welcome back!</h1>
          <p className="text-sm text-[#8b95a7] mt-1">
            Sign in with your email or social account
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-[#ff6d57]/10 border border-[#ff6d57]/40 text-[#ff6d57] rounded-lg text-sm">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => handleSocialLogin('google')}
          className="flex items-center justify-center gap-3 w-full rounded-full transition-all py-[12px] px-6 text-sm font-medium text-white border border-[#2a333e] bg-[#1f252f] hover:border-[#864ffe] hover:bg-[#232a36] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? (
            <span className="w-5 h-5 border-2 border-[#8b95a7] border-t-[#864ffe] rounded-full animate-spin"></span>
          ) : (
            <Image
              src="/images/icons/google.svg"
              alt="google"
              width={20}
              height={20}
            />
          )}
          <span>{loading ? "Redirecting..." : "Continue with Google"}</span>
        </button>

        <div className="flex items-center gap-4 my-6">
          <div className="h-px flex-1 bg-[#2a333e]" />
          <span className="text-xs text-[#8b95a7]">or continue with email</span>
          <div className="h-px flex-1 bg-[#2a333e]" />
        </div>

        <form onSubmit={handleSignIn}>
          <div className="mb-4">
            <label htmlFor="email" className="mb-2 text-sm font-medium text-white block">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              className={inputClass}
              placeholder="example@taxwise.ng"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="password" className="text-sm font-medium text-white">
                Password
              </label>
              <Link
                href="/auth/forgot-password"
                className="text-sm text-[#a585ff] font-medium transition-colors hover:text-[#864ffe]"
              >
                Forgot Password?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              className={inputClass}
              placeholder="Type password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full rounded-full py-[13px] px-6 text-sm font-semibold text-white transition-all disabled:opacity-80 disabled:cursor-not-allowed ${
              loading
                ? "bg-green-600 hover:bg-green-500"
                : "bg-primary-600 hover:bg-primary-700 shadow-[0_8px_24px_rgba(134,79,254,0.35)]"
            }`}
          >
            <span className="flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Signing In...</span>
                </>
              ) : "Sign In"}
            </span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#8b95a7]">
          Don&apos;t have an account?{" "}
          <Link
            href="/auth/sign-up"
            className="text-[#a585ff] font-semibold transition-colors hover:text-[#864ffe]"
          >
            Sign Up
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
};

export default SignInForm;
