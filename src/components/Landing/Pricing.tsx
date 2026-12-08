import { PLANS } from "@/lib/plans";
import { formatMoney } from "@/lib/format";
import { Badge, CtaButton, SectionHeading } from "./ui";

const planIcons: Record<string, React.ReactNode> = {
  free: (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
      <path d="M12 3v18M5 8l7-5 7 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  pro: (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
      <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  ),
  business: (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" aria-hidden="true">
      <rect x="4" y="8" width="16" height="12" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  ),
};

const Pricing = () => {
  return (
    <section id="pricing" className="scroll-mt-20 bg-[#13171e] py-[90px] md:py-[120px] lg:py-[160px]">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="space-y-12 md:space-y-16">
          <SectionHeading
            badge="Pricing"
            title="Pay for clarity, not complexity."
            description="Start free, upgrade when filing season heats up. Prices in Nigerian Naira — billed monthly."
          />

          <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3 xl:gap-6">
            {PLANS.map((plan) => {
              const popular = plan.popular;
              return (
                <article
                  key={plan.id}
                  className={`relative flex flex-col rounded-[20px] p-8 transition-all duration-300 ${
                    popular
                      ? "border border-[#864ffe]/60 bg-[#1f252f] shadow-[0_0_60px_-15px_rgba(134,79,254,0.45)]"
                      : "border border-[#2a333e] bg-[#181d26]"
                  }`}
                >
                  {popular && (
                    <Badge className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#c6f56f] text-[#1a1a1c]">
                      Most popular
                    </Badge>
                  )}

                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-[20px] font-semibold text-[#fcfcfc]">{plan.name}</h3>
                      <p className="mt-1 text-[13px] text-[#8b95a7]">{plan.description}</p>
                    </div>
                    <span
                      className={`flex size-11 items-center justify-center rounded-xl ${
                        popular
                          ? "bg-[#864ffe]/15 text-[#c3b1ff]"
                          : "border border-[#2a333e] bg-[#1f252f] text-[#a585ff]"
                      }`}
                    >
                      {planIcons[plan.id]}
                    </span>
                  </div>

                  <div className="mt-7 flex items-end gap-2">
                    <span className="text-[40px] font-semibold leading-none tracking-tight text-[#fcfcfc]">
                      {formatMoney(plan.priceNgn, "NGN")}
                    </span>
                    <span className="pb-1 text-[13px] text-[#8b95a7]">
                      {plan.interval === "forever"
                        ? "forever"
                        : plan.yearlyPriceNgn
                          ? "/month · or " + formatMoney(plan.yearlyPriceNgn, "NGN") + "/yr"
                          : "/month"}
                    </span>
                  </div>

                  <ul className="mt-8 flex-1 space-y-3.5 border-t border-[#2a333e] pt-7">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-3 text-[14px] text-[#eaeceb]">
                        <svg viewBox="0 0 24 24" className="mt-0.5 size-4.5 shrink-0" fill="none" aria-hidden="true">
                          <path
                            d="m5 12.5 4.5 4.5L19 7.5"
                            stroke={popular ? "#c6f56f" : "#a585ff"}
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-8">
                    {plan.id === "free" ? (
                      <CtaButton href="/auth/sign-up" variant="ghost" className="w-full">
                        Start for free
                      </CtaButton>
                    ) : (
                      <CtaButton
                        href="/auth/sign-up"
                        variant={popular ? "primary" : "ghost"}
                        className="w-full"
                      >
                        {plan.id === "pro" ? "Go Pro" : "Go Business"}
                      </CtaButton>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <p className="text-center text-[13px] text-[#8b95a7]">
            All plans include bank-level encryption. Cancel anytime.
          </p>
        </div>
      </div>
    </section>
  );
};

export default Pricing;
