import { Lock, MapPin, Phone } from 'lucide-react';
import type { PublicStorefrontConfig } from '../types';
import type { AppRoute } from './Navbar';

interface FooterProps {
  storefront: PublicStorefrontConfig | null;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

export function Footer({ storefront, onNavigate }: FooterProps) {
  const settings = storefront?.settings;

  return (
    <footer className="border-t border-[#E6DFD3] bg-[#171412] text-[#D6CFC5]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-xl font-bold text-[#FCFBF8]">Oga&apos;s Kitchen</p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#A89F95]">
              Online ordering demonstration built for Oga&apos;s Kitchen — serving Calabar with
              evening and late-night Nigerian dishes.
            </p>
            <div className="mt-5 space-y-2 text-xs text-[#D6CFC5]">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
                <span>
                  {settings?.address ||
                    '226 MCC Road, beside Dafeu Pharmacy, Calabar, Cross River State, Nigeria.'}
                </span>
              </p>
              <p className="flex items-center gap-2 font-mono tabular-nums">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#D97706]" aria-hidden="true" />
                <span>{settings?.phone || '08131909809'}</span>
              </p>
            </div>
          </div>

          <div className="md:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A89F95]">
              Customer Links
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => onNavigate('home')} className="hover:text-white">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('menu')} className="hover:text-white">
                  Explore Menu
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('track')} className="hover:text-white">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('checkout')} className="hover:text-white">
                  Checkout
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A89F95]">
              Connect &amp; Management
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <a
                  href={`https://wa.me/${settings?.whatsapp_number || '2348131909809'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  WhatsApp Kitchen Line
                </a>
              </li>
              <li>
                <span className="text-[#A89F95]">Instagram / Facebook (Placeholder Links)</span>
              </li>
              <li className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#3A332D] px-3.5 py-2 text-xs font-semibold text-[#FCFBF8] transition-colors hover:border-[#C2410C] hover:bg-[#C2410C]/15"
                >
                  <Lock className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                  Restaurant Admin Portal (/admin/)
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-[#2E2823] pt-6 text-xs text-[#8E857B] sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Oga&apos;s Kitchen Calabar. Demonstration Platform.</p>
          <p>Sample menu items, testimonials, and demo orders shown for preview.</p>
        </div>
      </div>
    </footer>
  );
}
