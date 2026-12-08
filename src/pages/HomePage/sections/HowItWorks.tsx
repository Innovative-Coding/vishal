import { howItWorks } from '../data';

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 px-4 py-12 md:px-8">
      <div className="mx-auto max-w-7xl">
        <h2 className="text-3xl font-bold tracking-[-0.04em] text-[#1e2a39]">How It Works</h2>
        <p className="mt-2 text-base text-[#64748b]">Simple steps to book your perfect room</p>

        <div className="mt-10 grid gap-6 md:grid-cols-4">
          {howItWorks.map((item) => (
            <div key={item.step} className="rounded-[22px] border border-[#edf1f5] bg-white p-5 text-center shadow-[0_12px_30px_rgba(15,23,42,0.04)]">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#eef4ff] text-xl font-bold text-[#1e2a39]">
                {item.step}
              </div>
              <h3 className="mt-5 text-xl font-bold text-[#1e2a39]">{item.title}</h3>
              <p className="mt-3 text-sm leading-6 text-[#64748b]">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
