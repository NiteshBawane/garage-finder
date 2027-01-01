import { CheckCircle2, Compass, ShieldCheck, Smartphone } from 'lucide-react';
import { ROADMAP_ITEMS, WHY_GARAGE_FINDER_POINTS } from '../data/demoGarages';
import { ImageWithFallback } from './ImageWithFallback';

const WHY_IMAGE_SRC = '/src/assets/images/why_garage_service_1798555529031.jpg';

const POINT_ICONS = [Compass, CheckCircle2, ShieldCheck, Smartphone];

export function WhyGarageFinder() {
  return (
    <section
      id="about-us"
      className="border-t border-slate-200 bg-[#F8FAFC] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left: Why Garage Finder pillars */}
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-sm font-medium text-[#0F6E50]">
              About Garage Finder
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">
              Why Garage Finder
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              Built specifically with Chandrapur’s daily commuters, highway travellers, and commercial transport operators in mind—prioritising honest information, quick navigation, and mobile readiness.
            </p>

            <div className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {WHY_GARAGE_FINDER_POINTS.map((point, index) => {
                const Icon = POINT_ICONS[index] ?? Compass;
                return (
                  <div key={point.title} className="border-t border-slate-200 pt-5">
                    <Icon className="h-5 w-5 text-[#168B66]" aria-hidden="true" />
                    <h3 className="mt-3 font-display text-lg font-semibold text-[#102A43]">
                      {point.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {point.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Editorial mechanic photo + architecture roadmap note */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <div className="overflow-hidden rounded-2xl bg-[#102A43]">
              <ImageWithFallback
                src={WHY_IMAGE_SRC}
                alt="Mechanic carefully inspecting motorcycle brake assembly inside a clean sunlit garage workshop"
                fallbackTitle="Dependable Vehicle Care"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h3 className="font-display text-base font-semibold text-[#102A43]">
                Platform capabilities &amp; roadmap
              </h3>
              <dl className="mt-4 space-y-3 text-sm">
                {ROADMAP_ITEMS.map((item) => (
                  <div key={item.label} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                    <dt className="shrink-0 font-semibold text-[#0F6E50] sm:w-32">
                      {item.label}
                    </dt>
                    <dd className="text-slate-600">{item.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
