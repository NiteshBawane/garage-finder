import { Globe, Instagram, Linkedin, Share2 } from 'lucide-react';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
  onOpenLegal: (doc: 'privacy' | 'terms') => void;
  onOpenRegister: (tab: 'user' | 'owner') => void;
}

export function Footer({ onNavigate, onOpenLegal, onOpenRegister }: FooterProps) {
  const year = new Date().getFullYear();

  const socialPlaceholders = [
    { label: 'Website placeholder', icon: Globe },
    { label: 'Instagram placeholder', icon: Instagram },
    { label: 'LinkedIn placeholder', icon: Linkedin },
    { label: 'Share link placeholder', icon: Share2 },
  ];

  return (
    <footer className="bg-[#102A43] text-slate-200">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
                  <circle cx="12" cy="11" r="2.2" className="fill-[#1FA378] stroke-[#1FA378]" />
                </svg>
              </span>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                Garage Finder
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
              Vehicle garage discovery, registration, and roadside assistance platform launching in Chandrapur, Maharashtra for two-wheelers, cars, SUVs, trucks, buses, and commercial fleets.
            </p>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-display text-sm font-semibold text-white">Platform</h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('find-garage')}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Find Garage
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenRegister('owner')}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Register Garage
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenRegister('user')}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  User Sign-Up
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about-us')}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  About
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact-us')}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Contact
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-display text-sm font-semibold text-white">Legal</h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="text-slate-300 transition-colors hover:text-white"
                >
                  Terms
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-display text-sm font-semibold text-white">Social Links</h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Official social handles will be connected during the public launch phase.
            </p>
            <div className="mt-4 flex items-center gap-2.5">
              {socialPlaceholders.map((item) => {
                const Icon = item.icon;
                return (
                  <span
                    key={item.label}
                    role="img"
                    aria-label={`${item.label} (coming soon)`}
                    title={`${item.label} — coming soon`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Garage Finder · Chandrapur, Maharashtra, India.</p>
          <p>Maps powered by Google Maps Platform.</p>
        </div>
      </div>
    </footer>
  );
}
