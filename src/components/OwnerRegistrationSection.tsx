import { ArrowRight, Check } from 'lucide-react';
import { ImageWithFallback } from './ImageWithFallback';

interface OwnerRegistrationSectionProps {
  onOpenRegister: (tab: 'owner' | 'user') => void;
}

const OWNER_IMAGE_SRC = '/src/assets/images/owner_workshop_bay_1798555528531.jpg';

const BENEFITS = [
  'Publish your Chandrapur workshop directly to the live directory',
  'Pin your exact address on Google Maps for instant customer directions',
  'Receive direct calls matching your vehicle categories and services',
  'Manage saved garages, vehicles, and listings from your account page',
];

export function OwnerRegistrationSection({
  onOpenRegister,
}: OwnerRegistrationSectionProps) {
  return (
    <section
      id="register-garage"
      className="bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="relative order-2 overflow-hidden rounded-2xl bg-[#F2F6FA] lg:order-1 lg:col-span-6">
            <ImageWithFallback
              src={OWNER_IMAGE_SRC}
              alt="Clean organized independent vehicle workshop bay servicing both a car and a commuter motorcycle"
              fallbackTitle="Register Your Workshop"
              className="aspect-[4/3] h-full w-full object-cover lg:aspect-auto"
            />
          </div>

          <div className="order-1 flex flex-col justify-center lg:order-2 lg:col-span-6">
            <p className="text-sm font-medium text-[#0F6E50]">
              For workshop owners &amp; regular drivers
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">
              Own a Garage? Join Garage Finder.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Help drivers and fleet operators in Chandrapur discover your workshop on Google Maps, or create a Vehicle Owner account to keep your vehicles and favourite garages saved for regular trips.
            </p>

            <ul className="mt-6 space-y-3">
              {BENEFITS.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-sm leading-relaxed text-slate-700">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F0FAF6] text-[#168B66]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenRegister('owner')}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#102A43] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#193B5C]"
              >
                <span>Register Your Garage</span>
                <ArrowRight className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenRegister('user')}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#102A43] transition-colors hover:bg-slate-50"
              >
                <span>Register as Vehicle Owner</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
