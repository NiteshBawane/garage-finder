import { Compass, PhoneCall, ShieldCheck, Truck } from 'lucide-react';
import { TRUST_FEATURES } from '../data/demoGarages';

const ICONS = {
  nearby: Compass,
  'direct-contact': PhoneCall,
  roadside: Truck,
  verified: ShieldCheck,
};

export function TrustStrip() {
  return (
    <section
      aria-label="Key platform capabilities"
      className="border-y border-slate-200 bg-white"
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {TRUST_FEATURES.map((feature) => {
            const Icon = ICONS[feature.id as keyof typeof ICONS] ?? Compass;
            return (
              <div key={feature.id} className="flex flex-col gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0FAF6] text-[#168B66]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#102A43]">
                    {feature.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
