import { ArrowRight, BatteryCharging, CircleDot, Wrench } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';

interface RoadsideAssistanceProps {
  onRequestMechanic: () => void;
}

const ROADSIDE_IMAGE_SRC = '/src/assets/images/roadside_assistance_scene_1798555530603.jpg';

const SUPPORT_SCENARIOS = [
  {
    icon: CircleDot,
    title: 'Flat tyre & puncture help',
    detail: 'Quick roadside coordination planned for city lanes and highway shoulders.',
  },
  {
    icon: BatteryCharging,
    title: 'Battery jump-start',
    detail: 'Support for drained batteries on two-wheelers, cars, SUVs, and vans.',
  },
  {
    icon: Wrench,
    title: 'Breakdown diagnostics & towing',
    detail: 'Connect with equipped workshops for mechanical faults and safe towing.',
  },
];

export function RoadsideAssistance({ onRequestMechanic }: RoadsideAssistanceProps) {
  return (
    <section
      id="roadside-assistance"
      className="bg-[#102A43] py-16 text-white sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Editorial copy */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-emerald-300">
              Roadside assistance · Planned future launch feature
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Stuck on the Road? Roadside Assistance Built for Real Breakdowns.
            </h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200">
              When a vehicle stalls outside a workshop, drivers need calm, fast access to nearby mechanics. Real-time mechanic dispatch and SMS/call tracking are planned for a future phase—you can log a breakdown request below for record-keeping and call nearby garages directly from the map.
            </p>

            <ul className="mt-8 space-y-4">
              {SUPPORT_SCENARIOS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3.5">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-300">
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-slate-300">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onRequestMechanic}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#168B66] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#1FA378]"
              >
                <span>Request Mechanic</span>
                <ArrowRight className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <span className="text-xs leading-snug text-slate-300">
                Requests are saved for reference · Live dispatch coming soon
              </span>
            </div>
          </div>

          {/* Highway visual anchor */}
          <div className="relative overflow-hidden rounded-2xl bg-[#0A1B2C] lg:col-span-6">
            <ImageWithFallback
              src={ROADSIDE_IMAGE_SRC}
              alt="Roadside assistance service vehicle parked safely behind a car at twilight along a highway with a mechanic carrying tools"
              fallbackTitle="Roadside Assistance Preview"
              className="aspect-[16/10] h-full w-full object-cover lg:aspect-auto"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0A1B2C]/80 via-transparent to-transparent"
            />
            <div className="absolute right-0 bottom-0 left-0 p-5 sm:p-6">
              <p className="text-sm font-medium text-white">
                Future phase: Verified towing and emergency mechanic dispatch across Chandrapur city limits and connecting highways.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
