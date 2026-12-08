const markets = [
  "Nigeria · NGN",
  "Ghana · GHS",
  "Kenya · KES",
  "Freelancers",
  "Solopreneurs",
  "Small businesses",
  "Accountants",
];

const TrustStrip = () => {
  return (
    <section className="border-y border-[#2a333e]/60 bg-[#0d1017] py-8">
      <div className="mx-auto max-w-[1290px] px-5">
        <p className="mb-5 text-center text-[12px] font-medium uppercase tracking-[0.18em] text-[#8b95a7]">
          Built for independent earners across Africa
        </p>
        <div
          className="relative overflow-hidden"
          style={{
            maskImage:
              "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 12%, black 88%, transparent)",
          }}
        >
          <div className="landing-marquee-track flex w-max items-center gap-4">
            {[...markets, ...markets].map((item, i) => (
              <span
                key={`${item}-${i}`}
                className="whitespace-nowrap rounded-full border border-[#2a333e] bg-[#181d26] px-5 py-2 text-[13px] font-medium text-[#b5b5b9]"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default TrustStrip;
