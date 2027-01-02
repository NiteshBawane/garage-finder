import { useEffect, useState } from 'react';
import { Menu, Siren, X } from 'lucide-react';

interface HeaderProps {
  activeView: 'home' | 'register';
  registerTab?: 'user' | 'owner';
  isSignedIn: boolean;
  onNavigate: (sectionId: string) => void;
  onOpenRegistrationPage: (tab: 'user' | 'owner') => void;
  onOpenEmergency: () => void;
}

const NAV_ITEMS = [
  { label: 'Home', target: 'home', action: 'scroll' as const },
  { label: 'Find Garage', target: 'find-garage', action: 'scroll' as const },
  { label: 'Register Garage', target: 'register-garage', action: 'owner-page' as const },
  { label: 'About Us', target: 'about-us', action: 'scroll' as const },
  { label: 'Contact Us', target: 'contact-us', action: 'scroll' as const },
];

export function Header({
  activeView,
  registerTab = 'user',
  isSignedIn,
  onNavigate,
  onOpenRegistrationPage,
  onOpenEmergency,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavClick = (item: (typeof NAV_ITEMS)[number]) => {
    setMobileMenuOpen(false);
    if (item.action === 'owner-page') {
      onOpenRegistrationPage('owner');
      return;
    }
    onNavigate(item.target);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand mark + wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigate('home');
          }}
          className="inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md py-1 text-left transition-opacity hover:opacity-85"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#102A43] text-white"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z" />
              <circle cx="12" cy="11" r="2.2" className="fill-[#168B66] stroke-[#168B66]" />
            </svg>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#102A43]">
            Garage Finder
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-6 lg:flex">
          {NAV_ITEMS.map((item) => {
            const isActive =
              (item.action === 'owner-page' && activeView === 'register' && registerTab === 'owner') ||
              (item.target === 'home' && activeView === 'home');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item)}
                className={`group relative shrink-0 whitespace-nowrap py-1.5 text-sm font-medium transition-colors ${
                  isActive ? 'text-[#102A43]' : 'text-slate-600 hover:text-[#102A43]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute right-0 bottom-0 left-0 h-0.5 origin-left bg-[#168B66] transition-transform duration-200 ${
                    isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Emergency CTA + primary action + mobile menu toggle */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenEmergency();
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-red-600 px-3 text-xs font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-red-700 sm:px-3.5 sm:text-sm"
          >
            <Siren className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Emergency</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenRegistrationPage('user')}
            className="hidden shrink-0 whitespace-nowrap rounded-lg bg-[#102A43] px-5 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#193B5C] sm:inline-flex"
          >
            {isSignedIn ? 'My Account' : 'Register / Login'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-[#102A43] transition-colors hover:bg-slate-50 lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation"
          className="animate-gf-fade-in border-t border-slate-200 bg-white lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className="flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-base font-medium text-[#102A43] transition-colors hover:bg-[#F2F6FA]"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenRegistrationPage('owner');
                }}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#168B66] px-4 text-sm font-semibold text-[#0F6E50] transition-colors hover:bg-[#F0FAF6]"
              >
                Register Your Garage
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenRegistrationPage('user');
                }}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#102A43] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#193B5C] sm:hidden"
              >
                {isSignedIn ? 'My Account' : 'Register / Login'}
              </button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
