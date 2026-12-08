import type { Metadata } from "next";
import "./landing.css";
import Navbar from "@/components/Landing/Navbar";
import Hero from "@/components/Landing/Hero";
import TrustStrip from "@/components/Landing/TrustStrip";
import Features from "@/components/Landing/Features";
import Benefits from "@/components/Landing/Benefits";
import HowItWorks from "@/components/Landing/HowItWorks";
import Stats from "@/components/Landing/Stats";
import Testimonials from "@/components/Landing/Testimonials";
import Pricing from "@/components/Landing/Pricing";
import Faq from "@/components/Landing/Faq";
import Cta from "@/components/Landing/Cta";
import Footer from "@/components/Landing/Footer";

export const metadata: Metadata = {
  title: "Taxwise – Tax clarity for African freelancers",
  description:
    "Upload statements, track deductibles and estimate your taxes across Nigeria, Ghana and Kenya. Built for freelancers, solopreneurs and accountants.",
};

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0f1217] font-sans text-[#eaeceb]">
      <Navbar />
      <main>
        <Hero />
        <TrustStrip />
        <Features />
        <Benefits />
        <HowItWorks />
        <Stats />
        <Testimonials />
        <Pricing />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </div>
  );
}
