import { CtaButton, Container } from "./ui";

const Cta = () => {
  return (
    <section className="bg-[#13171e] py-[90px] md:py-[120px]">
      <Container>
        <div className="relative overflow-hidden rounded-[28px] border border-[#864ffe]/40 bg-gradient-to-br from-[#1f252f] via-[#181d26] to-[#13171e] px-6 py-16 text-center md:px-12 md:py-20">
          {/* decorative glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[560px] -translate-x-1/2 rounded-full bg-[#864ffe]/25 blur-[100px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-[#83e7ee]/10 blur-[80px]"
          />

          <div className="relative mx-auto max-w-[680px]">
            <h2 className="text-balance text-[2rem] font-medium leading-[1.1] tracking-[-0.02em] text-[#fcfcfc] sm:text-4xl lg:text-[3rem]">
              Make this your calmest filing season yet.{" "}
              <span className="bg-gradient-to-r from-[#a585ff] to-[#83e7ee] bg-clip-text text-transparent">
                Start free today.
              </span>
            </h2>
            <p className="mx-auto mt-5 max-w-[520px] text-[15px] leading-relaxed text-[#b5b5b9] sm:text-base">
              Upload your first statement in under five minutes. See your
              categorized income, flagged deductibles and tax estimate — free,
              forever on the Free plan.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
              <CtaButton href="/auth/sign-up" className="w-[90%] px-9 py-3.5 sm:w-auto">
                Create free account
              </CtaButton>
              <CtaButton href="/auth/sign-in" variant="ghost" className="w-[90%] px-9 py-3.5 sm:w-auto">
                Sign in
              </CtaButton>
            </div>
            <p className="mt-6 text-[12px] text-[#8b95a7]">
              No credit card required · NGN, GHS &amp; KES supported
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
};

export default Cta;
