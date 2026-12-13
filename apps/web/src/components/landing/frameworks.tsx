const stacks = [
  "Next.js",
  "React",
  "Vue",
  "Svelte",
  "Astro",
  "Remix",
  "Vite",
  "Nuxt",
  "Express",
  "Fastify",
  "Django",
  "FastAPI",
  "Rails",
  "Laravel",
  "Solid",
  "Hugo",
];

export function Frameworks() {
  return (
    <section className="border-b border-white/[0.06] py-10">
      <p className="text-center text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-600">
        Bring the stack you already use
      </p>
      <div className="marquee relative mt-6 overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_12%,#000_88%,transparent)]">
        <div className="marquee-track gap-2.5">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 gap-2.5 pr-2.5" aria-hidden={copy === 1}>
              {stacks.map((stack) => (
                <span
                  key={`${copy}-${stack}`}
                  className="whitespace-nowrap rounded-full border border-white/[0.07] bg-white/[0.025] px-4 py-2 text-[12px] text-slate-400"
                >
                  {stack}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
