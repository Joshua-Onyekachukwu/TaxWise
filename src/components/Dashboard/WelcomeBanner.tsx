"use client";

import { Skeleton } from '@/components/Layout/Skeleton';
import React, { useEffect, useState } from "react";
import LoadingLink from "@/components/Layout/LoadingLink";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { toast } from "react-hot-toast";
import AccountFilter from "@/components/Dashboard/AccountFilter";
import { StatementUploader } from "./StatementUploader";

// Onboarding form, rendered conditionally
import { z } from "zod";
import { OnboardingSchema } from "@/lib/schemas";

const OnboardingForm = ({ user, onComplete }: { user: any; onComplete: () => void }) => {
  const supabase = createClient();
  const [userType, setUserType] = useState('freelancer');
  const [currency, setCurrency] = useState('NGN');
  const [taxYearStart, setTaxYearStart] = useState('2024-01-01');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = OnboardingSchema.safeParse({ user_type: userType, currency_code: currency, tax_year_start: taxYearStart });

    if (!result.success) {
      setErrors(result.error.flatten());
      return;
    }

    setErrors(null);
    setIsSubmitting(true);

    const { error } = await supabase
      .from('profiles')
      .update({
        user_type: userType,
        currency_code: currency,
        tax_year_start: taxYearStart,
      })
      .eq('user_id', user.id);

    if (error) {
      console.error('Error updating profile:', error);
      toast.error('Could not save your profile. Please try again.');
    } else {
      toast.success('Profile setup complete!');
      onComplete(); // Trigger the parent component to re-render
    }
    setIsSubmitting(false);
  };

  return (
    <div className="max-w-[600px]">
        <h1 className="text-2xl md:text-3xl font-bold !text-white mb-[10px] leading-tight">
            Welcome! Let\'s set up your account.
        </h1>
        <p className="text-white/80 text-sm md:text-base leading-relaxed mb-6">
            A few details are needed to tailor Taxwise for you.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label htmlFor="userType" className="block text-sm font-medium text-white/90">I am a...</label>
                <select id="userType" value={userType} onChange={(e) => setUserType(e.target.value)} className="block w-full px-3 py-2.5 mt-1 bg-white/10 border border-white/20 rounded-xl shadow-sm text-white focus:outline-none focus:ring-2 focus:ring-[#864ffe] focus:border-transparent">
                    <option value="individual">Individual</option>
                    <option value="freelancer">Freelancer</option>
                    <option value="business">Small Business</option>
                </select>
                {errors?.fieldErrors.user_type && <p className="text-red-400 text-sm mt-1">{errors.fieldErrors.user_type[0]}</p>}
            </div>
            <div>
                <label htmlFor="currency" className="block text-sm font-medium text-white/90">My primary currency is...</label>
                <select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className="block w-full px-3 py-2.5 mt-1 bg-white/10 border border-white/20 rounded-xl shadow-sm text-white focus:outline-none focus:ring-2 focus:ring-[#864ffe] focus:border-transparent">
                    <option value="NGN">Nigerian Naira (NGN)</option>
                    <option value="USD">US Dollar (USD)</option>
                    <option value="GBP">British Pound (GBP)</option>
                </select>
                {errors?.fieldErrors.currency_code && <p className="text-red-400 text-sm mt-1">{errors.fieldErrors.currency_code[0]}</p>}
            </div>
            <button type="submit" disabled={isSubmitting} className="w-full px-4 py-2.5 text-[#4a1599] bg-white rounded-full font-bold hover:bg-purple-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#864ffe] disabled:bg-gray-400 transition-colors">
                {isSubmitting ? 'Saving...' : 'Complete Setup'}
            </button>
        </form>
    </div>
  );
};


const WelcomeBanner: React.FC = () => {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [hasData, setHasData] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  const fetchUserAndData = async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession(); const user = session?.user;
      
      if (user) {
          setUser(user);

          // Fetch profile to check for onboarding status
          const { data: profileData } = await supabase
            .from('profiles')
            .select('user_type')
            .eq('user_id', user.id)
            .single();
          
          setProfile(profileData);
          
          // Only check for uploads if onboarding is complete
          if (profileData?.user_type) {
            const { count } = await supabase
              .from("uploads")
              .select("*", { count: 'exact', head: true })
              .eq("user_id", user.id);
            setHasData(count !== null && count > 0);
          }
      }
      setLoading(false);
  };

  useEffect(() => {
    fetchUserAndData();
  }, []);

  const needsOnboarding = !profile?.user_type;

  

  if (loading) {
      return (
        <div className="mb-[30px] p-[30px] rounded-2xl bg-[#181d26]">
          <Skeleton className="h-8 w-1/2 mb-4" />
          <Skeleton className="h-6 w-3/4" />
        </div>
      );
  }

// ... (rest of the file)

  // State 1: Onboarding needed
  if (needsOnboarding) {
    return (
        <div
            className="mb-[30px] p-[20px] md:p-[30px] rounded-2xl relative overflow-hidden shadow-sm border border-white/10"
            style={{ background: "linear-gradient(120deg, #4a1599 0%, #864ffe 55%, #6d1fe2 100%)" }}
        >
            <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-white opacity-5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
            <div className="relative z-[1] flex items-center justify-center">
                <OnboardingForm user={user} onComplete={fetchUserAndData} />
            </div>
        </div>
    );
  }

  // State 2: Onboarding complete, but no data uploaded yet
  if (!hasData) {
      const userName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || "User";
      return (
        <div
          className="mb-[30px] p-[20px] md:p-[30px] rounded-2xl relative overflow-hidden shadow-sm border border-white/10"
          style={{ background: "linear-gradient(120deg, #4a1599 0%, #864ffe 55%, #6d1fe2 100%)" }}
        >
          <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-white opacity-5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
          <div className="relative z-[1] grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div>
                <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold !text-white mb-[10px] leading-tight capitalize">
                    Welcome back, <span className="!text-purple-200">{userName}</span>
                </h1>
                <p className="text-white/80 text-sm md:text-base leading-relaxed">
                    Ready to get your taxes sorted? Let's start by uploading your latest bank statements.
                </p>
            </div>
            <div className="lg:col-span-1">
                <StatementUploader />
            </div>
          </div>
        </div>
      );
  }

  // State 3: Returning user with data
  return (
    <div className="mb-[30px] flex flex-col md:flex-row items-center justify-between gap-[20px]">
        <div>
            <h1 className="text-2xl font-bold text-black dark:text-white">
                Dashboard
            </h1>
            <p className="text-gray-500 text-sm">
                Overview of your financial performance and tax liability.
            </p>
        </div>
        <div className="flex gap-[10px] items-center">
            <AccountFilter />
            <LoadingLink
                href="/dashboard/uploads/create"
                className="inline-flex justify-center items-center gap-[8px] bg-[#864ffe] text-white py-[10px] px-[22px] rounded-full text-sm font-semibold hover:bg-[#7c31f6] transition-all shadow-[0_8px_24px_rgba(134,79,254,0.3)]"
            >
                <i className="material-symbols-outlined !text-[20px]">add</i>
                Upload New
            </LoadingLink>
        </div>
    </div>
  );
};

export default WelcomeBanner;
