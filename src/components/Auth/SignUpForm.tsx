"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { z } from "zod";
import { SignUpSchema } from "@/lib/schemas";
import { toast } from "react-hot-toast";
import AuthSplitLayout from "@/components/Auth/AuthSplitLayout";

const inputClass =
  "w-full h-[52px] rounded-xl bg-[#1f252f] border border-[#2a333e] px-4 text-sm text-white placeholder-[#8b95a7] outline-none transition-all focus:border-[#a585ff] focus:ring-2 focus:ring-[#864ffe]/30";

const SignUpForm: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = SignUpSchema.safeParse({ fullName, email, password });

    if (!result.success) {
      setError(result.error.flatten().fieldErrors.fullName?.[0] || result.error.flatten().fieldErrors.email?.[0] || result.error.flatten().fieldErrors.password?.[0] || '');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${location.origin}/auth/callback`,
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) {
        throw error;
      }

      if (data.session) {
        router.push("/dashboard");
      } else {
        toast.success("Check your email for the confirmation link!");
        router.push("/auth/sign-in");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = async (provider: 'google') => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <AuthSplitLayout tagline="Start filing smarter this tax season.">
      <div className="rounded-2xl border border-[#2a333e] bg-[#181d26] p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Sign Up to Taxwise</h1>
          <p className="text-sm text-[#8b95a7] mt-1">
            Start your journey to stress-free taxes
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-[#ff6d57]/10 border border-[#ff6d57]/40 text-[#ff6d57] rounded-lg text-sm">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={() => handleSocialLogin('google')}
          className="flex items-center justify-center gap-3 w-full rounded-full transition-all py-[12px] px-6 text-sm font-medium text-white border border-[#2a333e] bg-[#1f252f] hover:border-[#864ffe] hover:bg-[#232a36]"
        >
          <Image
            src="/images/icons/google.svg"
            alt="google"
            width={20}
            height={20}
          />
          <span>Sign up with Google</span>
        </button>

        <div className="flex items-center gap-4 my-6">
          <div className="h-px flex-1 bg-[#2a333e]" />
          <span className="text-xs text-[#8b95a7]">or continue with email</span>
          <div className="h-px flex-1 bg-[#2a333e]" />
        </div>

        <form onSubmit={handleSignUp}>
          <div className="mb-4">
            <label htmlFor="fullName" className="mb-2 text-sm font-medium text-white block">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              className={inputClass}
              placeholder="Enter your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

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
            <label htmlFor="password" className="mb-2 text-sm font-medium text-white block">
              Password
            </label>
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
            className="w-full rounded-full py-[13px] px-6 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 transition-all shadow-[0_8px_24px_rgba(134,79,254,0.35)] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="flex items-center justify-center gap-2">
              {loading ? "Creating Account..." : "Sign Up"}
            </span>
          </button>
        </form>

        <p className="mt-6 text-xs text-[#8b95a7] leading-relaxed">
          By confirming your email, you agree to our{" "}
          <Link
            href="#"
            className="text-[#b5b5b9] font-medium transition-colors hover:text-[#a585ff]"
          >
            Terms of Service
          </Link>{" "}
          and that you have read and understood our{" "}
          <Link
            href="#"
            className="text-[#b5b5b9] font-medium transition-colors hover:text-[#a585ff]"
          >
            Privacy Policy
          </Link>
        </p>

        <p className="mt-4 text-center text-sm text-[#8b95a7]">
          Already have an account?{" "}
          <Link
            href="/auth/sign-in"
            className="text-[#a585ff] font-semibold transition-colors hover:text-[#864ffe]"
          >
            Sign In
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
};

export default SignUpForm;
