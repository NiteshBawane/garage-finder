import { HOW_IT_WORKS_STEPS } from '../data/demoGarages';

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="border-t border-slate-200 bg-[#F8FAFC] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#0F6E50]">
            Simple roadside workflow
          </p>
          <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">
            How It Works
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Designed so stranded drivers and fleet managers can locate the right workshop in under a minute without creating an account first.
          </p>
        </div>

        <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item, idx) => (
            <li
              key={item.step}
              className="relative flex flex-col border-t border-slate-300 pt-6"
            >
              <span className="font-mono text-sm font-medium text-[#168B66] tabular-nums">
                {item.step}.
              </span>
              <h3 className="mt-3 font-display text-xl font-semibold text-[#102A43]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
              {idx < HOW_IT_WORKS_STEPS.length - 1 && (
                <span className="sr-only">Next step follows.</span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
