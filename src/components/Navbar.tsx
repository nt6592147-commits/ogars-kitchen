import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

export type AppRoute = 'home' | 'menu' | 'track' | 'checkout' | 'success' | 'admin';

interface NavbarProps {
  currentRoute: AppRoute;
  cartCount: number;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onOpenCart: () => void;
}

export function Navbar({ currentRoute, cartCount, onNavigate, onOpenCart }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(route, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6DFD3] bg-[#FCFBF8]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl font-bold tracking-tight text-[#171412] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C2410C]"
        >
          Oga&apos;s Kitchen
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A433D]" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171412] ${
              currentRoute === 'home' ? 'text-[#C2410C] font-semibold' : ''
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => handleNav('menu')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171412] ${
              currentRoute === 'menu' ? 'text-[#C2410C] font-semibold' : ''
            }`}
          >
            Our Menu
          </button>
          <button
            type="button"
            onClick={() => handleNav('track')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#171412] ${
              currentRoute === 'track' ? 'text-[#C2410C] font-semibold' : ''
            }`}
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => handleNav('home', 'about-ogas')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#171412]"
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => handleNav('home', 'contact-ogas')}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-[#171412]"
          >
            Contact
          </button>
        </nav>

        {/* Zone 3: Cart trigger + Order Now CTA */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping cart with ${cartCount} items`}
            className="relative flex h-10 items-center gap-2 rounded-lg border border-[#E6DFD3] bg-white px-3 text-sm font-medium text-[#171412] transition-colors hover:border-[#C2410C]/40 hover:bg-[#F4F0E8] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
            <span className="tabular-nums">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('menu')}
            className="hidden sm:inline-flex h-10 items-center justify-center rounded-lg bg-[#C2410C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#9A3412] whitespace-nowrap shrink-0"
          >
            Order Now
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E6DFD3] bg-white text-[#171412] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E6DFD3] bg-[#FCFBF8] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {[
              { label: 'Home', action: () => handleNav('home') },
              { label: 'Our Menu', action: () => handleNav('menu') },
              { label: 'Track Order', action: () => handleNav('track') },
              { label: 'About Us', action: () => handleNav('home', 'about-ogas') },
              { label: 'Contact & Hours', action: () => handleNav('home', 'contact-ogas') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="flex h-11 items-center rounded-lg px-3 text-left text-sm font-medium text-[#171412] hover:bg-[#F4F0E8]"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('menu')}
              className="mt-2 flex h-11 items-center justify-center rounded-lg bg-[#C2410C] px-4 text-sm font-semibold text-white"
            >
              Order Now
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
