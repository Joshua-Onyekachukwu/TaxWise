import Image from "next/image";
import { Badge, Container, CtaButton } from "./ui";

const Hero = () => {
  return (
    <section className="relative overflow-hidden pt-[170px] pb-[80px] sm:pt-[190px] lg:pt-[220px] lg:pb-[110px]">
      {/* ambient background glows (template's hero bg image, rebuilt in CSS) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, rgba(134,79,254,0.16) 0%, rgba(134,79,254,0) 70%), radial-gradient(40% 35% at 85% 20%, rgba(195,245,111,0.06) 0%, rgba(195,245,111,0) 70%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#864ffe]/50 to-transparent"
      />

      <Container className="relative">
        <div className="flex flex-col items-center">
          <Badge className="mb-5 md:mb-6">Now live in Nigeria, Ghana &amp; Kenya</Badge>

          <div className="max-w-[880px] space-y-5 text-center md:space-y-6">
            <h1 className="text-balance font-medium tracking-[-0.03em] text-[#fcfcfc] text-[2.6rem] leading-[1.04] sm:text-6xl lg:text-[4.25rem]">
              Tax season,{" "}
              <span className="bg-gradient-to-r from-[#a585ff] via-[#864ffe] to-[#83e7ee] bg-clip-text text-transparent">
                minus the panic.
              </span>
            </h1>
            <p className="mx-auto max-w-[640px] text-pretty text-[15px] leading-relaxed text-[#b5b5b9] sm:text-lg">
              Taxwise reads your bank and payment statements, sorts every
              transaction, flags what you can deduct, and estimates what you
              owe — so freelancers in Lagos, Accra and Nairobi file with
              confidence.
            </p>
          </div>

          <div className="mt-9 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row sm:gap-4 md:mt-11">
            <CtaButton href="/auth/sign-up" className="w-[90%] sm:w-auto">
              Get started free
            </CtaButton>
            <CtaButton href="#how-it-works" variant="ghost" className="w-[90%] sm:w-auto">
              See how it works
            </CtaButton>
          </div>

          <p className="mt-5 text-[13px] text-[#8b95a7]">
            Free plan forever · No credit card required · NGN, GHS &amp; KES
          </p>
        </div>

        {/* Hero visual — dashboard preview in a browser frame */}
        <div className="relative mx-auto mt-14 max-w-[1020px] md:mt-16">
          <div
            aria-hidden="true"
            className="absolute -inset-x-6 -top-10 -bottom-10 rounded-[40px] bg-[radial-gradient(closest-side,rgba(134,79,254,0.22),rgba(134,79,254,0))] blur-2xl"
          />
          <div className="relative overflow-hidden rounded-2xl border border-[#2a333e] bg-[#181d26] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.8)]">
            {/* browser chrome */}
            <div className="flex items-center gap-3 border-b border-[#2a333e] bg-[#0f1217] px-4 py-3">
              <div className="flex gap-1.5">
                <span className="size-3 rounded-full bg-[#ff5f57]" />
                <span className="size-3 rounded-full bg-[#febc2e]" />
                <span className="size-3 rounded-full bg-[#28c840]" />
              </div>
              <div className="mx-auto flex w-full max-w-[280px] items-center justify-center rounded-md bg-[#181d26] px-3 py-1 text-[11px] text-[#8b95a7]">
                app.taxwise.ng/dashboard
              </div>
              <div className="w-[52px]" />
            </div>
            <Image
              src="/images/live-dashboard.jpg"
              alt="Taxwise dashboard showing categorized transactions and tax estimates"
              width={945}
              height={969}
              className="h-auto w-full object-cover"
              priority
            />
          </div>

          {/* floating stat chips */}
          <div className="landing-float absolute -left-2 top-16 hidden rounded-2xl border border-[#2a333e] bg-[#181d26]/95 px-4 py-3 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.7)] backdrop-blur-md sm:block md:-left-8">
            <p className="text-[11px] uppercase tracking-wider text-[#8b95a7]">
              Estimated tax due
            </p>
            <p className="mt-0.5 text-lg font-semibold text-[#fcfcfc]">₦84,200</p>
            <p className="text-[11px] text-[#c6f56f]">↓ 12% vs last quarter</p>
          </div>
          <div className="landing-float-delayed absolute -right-2 bottom-20 hidden rounded-2xl border border-[#2a333e] bg-[#181d26]/95 px-4 py-3 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.7)] backdrop-blur-md sm:block md:-right-8">
            <p className="text-[11px] uppercase tracking-wider text-[#8b95a7]">
              Receipts matched
            </p>
            <p className="mt-0.5 text-lg font-semibold text-[#fcfcfc]">1,248</p>
            <p className="text-[11px] text-[#83e7ee]">this filing period</p>
          </div>
        </div>
      </Container>
    </section>
  );
};

export default Hero;
