import Image from "next/image";
import { SectionHeading } from "./ui";

const testimonials = [
  {
    quote:
      "I used to dread February. This year I uploaded three statements on a Sunday, Taxwise flagged my internet and equipment costs, and my accountant had the report before Monday.",
    name: "Amara Okafor",
    role: "Product Designer",
    location: "Lagos, Nigeria",
    image: "/images/users/user1.jpg",
  },
  {
    quote:
      "As a developer billing clients in USD and cedis, I never knew what counted as deductible. Now I can see my real position in minutes instead of guessing at spreadsheets.",
    name: "Kwame Asante",
    role: "Full-stack Developer",
    location: "Accra, Ghana",
    image: "/images/users/user3.jpg",
  },
  {
    quote:
      "I share my Taxwise report link straight to my accountant. No more emailing PDFs back and forth — she just opens the link and we are done.",
    name: "Wanjiru Mwangi",
    role: "Content Writer",
    location: "Nairobi, Kenya",
    image: "/images/users/user5.jpg",
  },
];

const Stars = () => (
  <div className="flex gap-0.5" aria-label="5 out of 5 stars">
    {[...Array(5)].map((_, i) => (
      <svg key={i} viewBox="0 0 20 20" className="size-4" fill="#f9eb57" aria-hidden="true">
        <path d="M10 1.5 12.6 7l6 .9-4.3 4.2 1 6L10 15.3 4.7 18.1l1-6L1.4 7.9l6-.9L10 1.5Z" />
      </svg>
    ))}
  </div>
);

const Testimonials = () => {
  return (
    <section className="bg-[#0f1217] py-[90px] md:py-[120px] lg:py-[160px]">
      <div className="mx-auto max-w-[1290px] px-5">
        <div className="space-y-12 md:space-y-16">
          <SectionHeading
            badge="Loved by freelancers"
            title="People who used to dread tax week now do it on a Sunday."
            description="Real workflows from independent earners who file across Nigeria, Ghana and Kenya."
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:gap-6">
            {testimonials.map((t) => (
              <figure
                key={t.name}
                className="flex flex-col rounded-[20px] border border-[#2a333e] bg-[#181d26] p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#864ffe]/40"
              >
                <Stars />
                <blockquote className="mt-5 flex-1 text-[15px] leading-relaxed text-[#eaeceb]">
                  “{t.quote}”
                </blockquote>
                <figcaption className="mt-7 flex items-center gap-3.5 border-t border-[#2a333e] pt-5">
                  <Image
                    src={t.image}
                    alt={t.name}
                    width={44}
                    height={44}
                    className="size-11 rounded-full border border-[#2a333e] object-cover"
                  />
                  <div>
                    <p className="text-[14px] font-semibold text-[#fcfcfc]">{t.name}</p>
                    <p className="text-[12px] text-[#8b95a7]">
                      {t.role} · {t.location}
                    </p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>

          <p className="text-center text-[11px] text-[#5d6a7d]">
            Testimonials shown are illustrative personas.
          </p>
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
