import { CtaButton, SectionHeading } from "./ui";

const steps = [
  {
    step: "Step 1",
    title: "Connect or upload",
    description:
      "Create a free account, then upload statements or connect your payout accounts. Bank, wallet and marketplace exports all work.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-7" fill="none" aria-hidden="true">
        <path d="M12 16V6m0 0 4 4m-4-4-4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    step: "Step 2",
    title: "Review the categories",
    description:
      "Taxwise sorts income, expenses and deductibles for you. Spot-check the tags, fix anything odd, and watch the estimate update live.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-7" fill="none" aria-hidden="true">
        <path d="M12 3l7 3v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="m9 12 2 2 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    step: "Step 3",
    title: "File & share",
    description:
      "Download a filing-ready report, or send your accountant a secure share link. Deadlines stop being scary.",
    icon: (
      <svg viewBox="0 0 24 24" className="size-7" fill="none" aria-hidden="true">
        <path d="M14 5h5v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M19 5 10 14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
];

const HowItWorks = () => {
  return (
    <section id="how-it-works" className="scroll-mt-20 bg-[#0f1217] py-[90px] md:py-[120px] lg:py-[160px]">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="space-y-14 md:space-y-[70px]">
          <SectionHeading
            badge="How it works"
            title="From shoebox to filed in three steps."
            description="No accounting degree required. If you can upload a file, you can run your freelance taxes here."
          />

          <div className="flex flex-wrap items-stretch justify-center gap-5 lg:gap-6" role="list">
            {steps.map((s, idx) => (
              <div
                key={s.step}
                role="listitem"
                className="relative flex w-full max-w-[380px] flex-1 flex-col rounded-[20px] border border-[#2a333e] bg-[#181d26] p-8"
              >
                {/* connector arrow on desktop */}
                {idx < steps.length - 1 && (
                  <svg
                    viewBox="0 0 24 24"
                    className="absolute top-1/2 -right-4 hidden size-8 -translate-y-1/2 text-[#864ffe] lg:block xl:-right-5"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M4 12h14m0 0-6-6m6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-[#8b95a7]">{s.step}</p>
                  <span className="flex size-12 items-center justify-center rounded-xl border border-[#2a333e] bg-[#1f252f] text-[#a585ff]">
                    {s.icon}
                  </span>
                </div>
                <div className="mt-10 space-y-3">
                  <h3 className="text-[20px] font-semibold text-[#fcfcfc]">{s.title}</h3>
                  <p className="text-[14px] leading-relaxed text-[#b5b5b9]">{s.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center pt-2">
            <CtaButton href="/auth/sign-up" className="px-8 py-3.5 text-[15px]">
              Start free — no credit card required
            </CtaButton>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
