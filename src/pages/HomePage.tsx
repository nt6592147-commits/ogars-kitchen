import { ArrowRight, Clock, MapPin, MessageCircle, Moon, Phone, Plus, ShieldCheck, Utensils } from 'lucide-react';
import type { Meal, PublicStorefrontConfig } from '../types';
import { formatNaira } from '../utils/format';
import { DishMedia } from '../components/DishMedia';
import type { AppRoute } from '../components/Navbar';

interface HomePageProps {
  meals: Meal[];
  storefront: PublicStorefrontConfig | null;
  loading: boolean;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onSelectMeal: (meal: Meal) => void;
  onQuickAdd: (meal: Meal) => void;
}

const DEMO_TESTIMONIALS = [
  {
    name: 'Ekaette Bassey',
    context: 'Marian Road, Calabar · Demo Customer Review',
    quote:
      'Ordered the smoky party Jollof and Afang soup at 10:15 PM after a long clinic shift. Arrived piping hot in 35 minutes and the WhatsApp confirmation made it effortless.',
  },
  {
    name: 'Chidi Okafor',
    context: 'Ndidem Usang Iso, Calabar · Demo Customer Review',
    quote:
      'Being able to see the exact Night Kitchen closing time and schedule a meal before evening rush saves so much back-and-forth calling.',
  },
  {
    name: 'Nsikak Udoh',
    context: 'MCC Road Pickup · Demo Customer Review',
    quote:
      'I picked up the Night Feast Platter right beside Dafeu Pharmacy. Clean packaging, generous portions, and live order tracking.',
  },
];

function formatHourRange(open: string, close: string): string {
  const fmt = (hhmm: string) => {
    const [hStr, mStr] = hhmm.split(':');
    const h = Number(hStr);
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${mStr} ${period}`;
  };
  return `${fmt(open)} – ${fmt(close)}`;
}

export function HomePage({
  meals,
  storefront,
  loading,
  onNavigate,
  onSelectMeal,
  onQuickAdd,
}: HomePageProps) {
  const featuredMeals = meals.filter((m) => m.is_featured).slice(0, 6);
  const displayMeals = featuredMeals.length > 0 ? featuredMeals : meals.slice(0, 6);
  const kitchenStatus = storefront?.kitchen_status;
  const settings = storefront?.settings;

  const whatsappDirectUrl = `https://wa.me/${settings?.whatsapp_number || '2348131909809'}?text=${encodeURIComponent(
    "Hello Oga's Kitchen, I would like to place an inquiry about tonight's menu."
  )}`;

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-[#171412] text-[#FCFBF8]">
        <div className="mx-auto grid max-w-6xl items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center px-4 py-14 sm:px-6 lg:col-span-6 lg:py-20 lg:pr-12">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#E6DFD3]/80">
              <Moon className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
              <span>{kitchenStatus ? `Night Kitchen: ${kitchenStatus.status_label}` : 'Night Kitchen Calabar'}</span>
              <span aria-hidden="true">·</span>
              <span>{kitchenStatus?.today_hours || '4:00 PM – 1:00 AM WAT'}</span>
            </div>

            <h1 className="mt-4 max-w-xl font-display text-[clamp(2.25rem,4vw,3.65rem)] font-bold leading-[1.08] tracking-tight text-balance text-[#FCFBF8]">
              Good Food. Great Taste. Delivered to You.
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#D6CFC5]">
              Your cravings deserve something special. Explore delicious meals prepared with care at
              Oga&apos;s Kitchen — Calabar&apos;s evening and late-night culinary kitchen on MCC Road.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#C2410C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9A3412] whitespace-nowrap shrink-0"
              >
                Order Now
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                className="inline-flex h-12 items-center justify-center rounded-lg border border-[#3A332D] bg-transparent px-6 text-sm font-semibold text-[#FCFBF8] transition-colors hover:border-[#D97706] hover:bg-white/5 whitespace-nowrap shrink-0"
              >
                Explore Our Menu
              </button>
            </div>

            {kitchenStatus && !kitchenStatus.can_order_now && (
              <p className="mt-5 text-xs text-[#FCD34D]">
                {kitchenStatus.reason}{' '}
                {kitchenStatus.can_schedule
                  ? 'Scheduled pre-orders for our next evening service are open.'
                  : ''}
              </p>
            )}
          </div>

          <div className="relative min-h-[300px] lg:col-span-6 lg:min-h-[500px]">
            <img
              src="/src/assets/images/hero_jollof_feast_1797106556608.jpg"
              alt="Smoky Nigerian party Jollof rice with grilled chicken and sweet fried plantains at Oga's Kitchen"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171412]/80 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#171412] lg:via-[#171412]/20 lg:to-transparent" />
          </div>
        </div>

        {/* 4-column summary bar below hero split */}
        <div className="border-t border-[#2E2823]">
          <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-[#2E2823] px-4 sm:grid-cols-2 sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:divide-x">
            <div className="py-5 lg:pr-6">
              <p className="text-xs font-medium text-[#A89F95]">Kitchen Location</p>
              <p className="mt-1 text-sm font-semibold text-[#FCFBF8]">226 MCC Road, Calabar</p>
            </div>
            <div className="py-5 sm:pl-6 lg:px-6">
              <p className="text-xs font-medium text-[#A89F95]">Night Kitchen Hours</p>
              <p className="mt-1 text-sm font-semibold text-[#FCFBF8]">
                {kitchenStatus?.today_hours || '4:00 PM – 1:00 AM WAT'}
              </p>
            </div>
            <div className="py-5 lg:px-6">
              <p className="text-xs font-medium text-[#A89F95]">Payment Options</p>
              <p className="mt-1 text-sm font-semibold text-[#FCFBF8]">Pay on Delivery or Pickup</p>
            </div>
            <div className="py-5 sm:pl-6 lg:pl-6">
              <p className="text-xs font-medium text-[#A89F95]">Direct Kitchen Line</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#FCD34D] tabular-nums">
                {settings?.phone || '08131909809'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured & Popular Meals Section */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E6DFD3] pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#C2410C]">
              Popular Tonight · Demo Menu Selection
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#171412]">
              Crafted fresh for Calabar evenings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C2410C] transition-colors hover:text-[#9A3412] whitespace-nowrap shrink-0"
          >
            View full menu ({meals.length} items)
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-4 text-xs text-[#6B6259]">
          Sample Nigerian dishes and prices shown for live demonstration. Every item, photograph, and
          price can be edited directly from the restaurant admin dashboard.
        </p>

        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="h-80 animate-pulse rounded-xl border border-[#E6DFD3] bg-[#F4F0E8]" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {displayMeals.map((meal) => (
              <article
                key={meal.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-[#E6DFD3] bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <button
                  type="button"
                  onClick={() => onSelectMeal(meal)}
                  className="text-left focus-visible:outline-2 focus-visible:outline-[#C2410C]"
                >
                  <DishMedia meal={meal} className="aspect-4/3 w-full" />
                </button>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#6B6259]">
                      <span>{meal.category_name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{meal.prep_time_mins} mins</span>
                      <span aria-hidden="true">·</span>
                      <span className={meal.is_available ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                        {meal.is_available ? 'Available' : 'Sold Out'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectMeal(meal)}
                      className="mt-1.5 block text-left"
                    >
                      <h3 className="font-display text-lg font-bold text-[#171412] group-hover:text-[#C2410C] transition-colors">
                        {meal.name}
                      </h3>
                    </button>

                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#4A433D]">
                      {meal.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#F4F0E8] pt-4">
                    <span className="font-mono text-base font-semibold text-[#171412] tabular-nums">
                      {formatNaira(meal.price)}
                    </span>

                    <button
                      type="button"
                      disabled={!meal.is_available}
                      onClick={() => onQuickAdd(meal)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#171412] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C2410C] disabled:cursor-not-allowed disabled:bg-[#E6DFD3] disabled:text-[#6B6259] whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add to Cart
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Why Choose Oga's Kitchen & How Ordering Works */}
      <section id="about-ogas" className="border-y border-[#E6DFD3] bg-[#F4F0E8]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold tracking-wide text-[#C2410C]">
                Why Choose Oga&apos;s Kitchen
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#171412]">
                Built for Calabar&apos;s evening cravings, without the phone tag
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#4A433D]">
                Located at 226 MCC Road beside Dafeu Pharmacy, Oga&apos;s Kitchen pairs Cross River
                culinary tradition with clear online ordering. Customers browse live availability,
                place delivery or pickup orders in seconds, and receive instant WhatsApp
                confirmation.
              </p>

              <div className="mt-8 space-y-5 border-t border-[#E6DFD3] pt-6">
                <div className="flex items-start gap-3">
                  <Utensils className="mt-0.5 h-5 w-5 shrink-0 text-[#C2410C]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#171412]">Prepared Fresh to Order</h3>
                    <p className="mt-1 text-sm text-[#4A433D]">
                      From Calabar Afang and Edikang Ikong to smoky firewood Jollof, every plate is
                      packed hot for pickup or dispatch.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C2410C]" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#171412]">Honest Pay on Delivery or Pickup</h3>
                    <p className="mt-1 text-sm text-[#4A433D]">
                      No confusing checkout gateways. Place your order, track kitchen progress live,
                      and settle on delivery or at the MCC Road counter.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8">
                <h3 className="font-display text-xl font-bold text-[#171412]">How Ordering Works</h3>
                <div className="mt-6 divide-y divide-[#E6DFD3]">
                  {[
                    {
                      step: '01. Explore the Menu',
                      detail:
                        'Filter across Rice & Specials, Swallow & Soups, Proteins, Snacks, Drinks, and Combos. Tap any dish for spice level and prep time.',
                    },
                    {
                      step: '02. Choose Delivery, Pickup, or Schedule',
                      detail:
                        'Enter your Calabar address for delivery or select counter pickup. Outside Night Kitchen hours, schedule ahead for the next evening service.',
                    },
                    {
                      step: '03. Confirm on WhatsApp & Track Live',
                      detail:
                        'Receive a unique order reference (e.g. OK-2026-0105) saved in the kitchen system, send it directly to WhatsApp, and track preparation live.',
                    },
                  ].map((item) => (
                    <div key={item.step} className="py-5 first:pt-0 last:pb-0">
                      <h4 className="font-display text-base font-bold text-[#171412]">{item.step}</h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#4A433D]">{item.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Customer Testimonials (Demo Content) */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#C2410C]">
              Customer Feedback · Demonstration Content
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-[#171412]">
              What evening diners appreciate
            </h2>
          </div>
          <p className="text-xs text-[#6B6259]">
            Sample testimonials shown for business demonstration
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {DEMO_TESTIMONIALS.map((t) => (
            <blockquote
              key={t.name}
              className="flex flex-col justify-between rounded-xl border border-[#E6DFD3] bg-white p-6"
            >
              <p className="text-sm leading-relaxed text-[#4A433D]">&ldquo;{t.quote}&rdquo;</p>
              <footer className="mt-6 border-t border-[#F4F0E8] pt-4">
                <p className="text-sm font-semibold text-[#171412]">{t.name}</p>
                <p className="mt-0.5 text-xs text-[#6B6259]">{t.context}</p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>

      {/* Location, Night Kitchen Hours & Contact */}
      <section id="contact-ogas" className="border-t border-[#E6DFD3] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold tracking-wide text-[#C2410C]">
                Visit or Contact Us
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold text-[#171412]">
                Find Oga&apos;s Kitchen in Calabar
              </h2>

              <div className="mt-6 space-y-4 text-sm text-[#4A433D]">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C2410C]" aria-hidden="true" />
                  <span>
                    {settings?.address ||
                      '226 MCC Road, beside Dafeu Pharmacy, Calabar, Cross River State, Nigeria.'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 shrink-0 text-[#C2410C]" aria-hidden="true" />
                  <span className="font-mono font-medium text-[#171412] tabular-nums">
                    {settings?.phone || '08131909809'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 shrink-0 text-[#C2410C]" aria-hidden="true" />
                  <span>
                    {kitchenStatus
                      ? `${kitchenStatus.status_label} · ${kitchenStatus.current_wat_time}`
                      : 'Evening & Night Service (WAT)'}
                  </span>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Chat on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-5 text-sm font-semibold text-[#171412] transition-colors hover:bg-[#F4F0E8] whitespace-nowrap shrink-0"
                >
                  Track an Order
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-xl border border-[#E6DFD3] bg-[#FCFBF8] p-6">
                <div className="flex items-center justify-between border-b border-[#E6DFD3] pb-3">
                  <h3 className="font-display text-lg font-bold text-[#171412]">
                    Night Kitchen Opening Hours
                  </h3>
                  <span className="text-xs font-medium text-[#6B6259]">West Africa Time (WAT)</span>
                </div>
                <div className="mt-3 divide-y divide-[#E6DFD3]">
                  {(storefront?.opening_hours || []).map((h) => (
                    <div key={h.day_of_week} className="flex items-center justify-between py-2.5 text-sm">
                      <span
                        className={
                          kitchenStatus?.current_day_name === h.day_name
                            ? 'font-semibold text-[#C2410C]'
                            : 'font-medium text-[#171412]'
                        }
                      >
                        {h.day_name}
                        {kitchenStatus?.current_day_name === h.day_name ? ' (Today)' : ''}
                      </span>
                      <span className="font-mono text-xs text-[#4A433D] tabular-nums">
                        {h.is_open ? formatHourRange(h.open_time, h.close_time) : 'Closed'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
