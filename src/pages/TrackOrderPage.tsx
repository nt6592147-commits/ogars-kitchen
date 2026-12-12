import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, MessageCircle, Search, XCircle } from 'lucide-react';
import type { Order, OrderStatus, PublicStorefrontConfig } from '../types';
import { buildWhatsAppOrderUrl, formatDateTimeWAT, formatNaira } from '../utils/format';

interface TrackOrderPageProps {
  initialRef?: string;
  initialPhone?: string;
  storefront: PublicStorefrontConfig | null;
}

const DELIVERY_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Out for Delivery',
  'Delivered',
];

const PICKUP_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Delivered',
];

export function TrackOrderPage({
  initialRef = '',
  initialPhone = '',
  storefront,
}: TrackOrderPageProps) {
  const [orderRef, setOrderRef] = useState(initialRef);
  const [phone, setPhone] = useState(initialPhone);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const lookupOrder = async (refValue: string, phoneValue: string) => {
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams({
        ref: refValue.trim(),
        phone: phoneValue.trim(),
      });
      const res = await fetch(`/api/track-order?${params.toString()}`);
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        setOrder(null);
        setError(data.error || 'No matching order found.');
        return;
      }
      setOrder(data.order);
    } catch {
      setError('Unable to reach server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialRef && initialPhone) {
      setOrderRef(initialRef);
      setPhone(initialPhone);
      void lookupOrder(initialRef, initialPhone);
    }
  }, [initialRef, initialPhone]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookupOrder(orderRef, phone);
  };

  const tryDemoOrder = () => {
    setOrderRef('OK-2026-0105');
    setPhone('08131900001');
    void lookupOrder('OK-2026-0105', '08131900001');
  };

  const steps = order?.order_type === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
  const activeIndex = order ? steps.indexOf(order.status) : -1;

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="border-b border-[#E6DFD3] pb-6">
        <p className="text-xs font-semibold tracking-wide text-[#C2410C]">
          Live Order Status
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#171412]">
          Track Your Order
        </h1>
        <p className="mt-2 text-sm text-[#4A433D]">
          Enter your order reference and phone number to check real-time preparation and delivery
          progress from Oga&apos;s Kitchen.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 grid gap-4 rounded-xl border border-[#E6DFD3] bg-white p-5 sm:grid-cols-12 sm:items-end"
      >
        <div className="sm:col-span-5">
          <label htmlFor="track-ref" className="block text-xs font-semibold text-[#4A433D]">
            Order Reference
          </label>
          <input
            id="track-ref"
            type="text"
            required
            value={orderRef}
            onChange={(e) => setOrderRef(e.target.value)}
            placeholder="e.g. OK-2026-0105"
            className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm uppercase text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-4">
          <label htmlFor="track-phone" className="block text-xs font-semibold text-[#4A433D]">
            Phone Number
          </label>
          <input
            id="track-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 08131900001"
            className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            Track
          </button>
        </div>

        <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F0E8] pt-3 text-xs text-[#6B6259]">
          <span>Want to preview live tracking with a sample order?</span>
          <button
            type="button"
            onClick={tryDemoOrder}
            className="font-semibold text-[#C2410C] hover:underline"
          >
            Load Demo Order (OK-2026-0105)
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {order && (
        <div className="mt-8 rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E6DFD3] pb-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs text-[#6B6259]">
                Placed {formatDateTimeWAT(order.created_at)} ·{' '}
                {order.order_type === 'delivery' ? 'Delivery' : 'Pickup'}
              </p>
              <h2 className="mt-1 font-mono text-2xl font-bold text-[#171412] tabular-nums">
                {order.order_ref}
              </h2>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-[#6B6259]">Current Status</p>
              <p
                className={`mt-0.5 font-display text-lg font-bold ${
                  order.status === 'Cancelled'
                    ? 'text-red-700'
                    : order.status === 'Delivered'
                    ? 'text-emerald-700'
                    : 'text-[#C2410C]'
                }`}
              >
                {order.status}
              </p>
            </div>
          </div>

          {/* Stepper */}
          {order.status === 'Cancelled' ? (
            <div className="mt-6 flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800">
              <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>This order was cancelled. Contact Oga&apos;s Kitchen on 08131909809 for assistance.</span>
            </div>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-5">
              {steps.map((step, idx) => {
                const completed = activeIndex >= idx;
                const current = activeIndex === idx;
                return (
                  <div
                    key={step}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      current
                        ? 'border-[#C2410C] bg-[#C2410C]/5'
                        : completed
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-[#E6DFD3] bg-[#FCFBF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#6B6259]">
                        0{idx + 1}
                      </span>
                      {completed && (
                        <Check
                          className={`h-4 w-4 ${current ? 'text-[#C2410C]' : 'text-emerald-700'}`}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p
                      className={`mt-2 text-xs font-semibold ${
                        current
                          ? 'text-[#C2410C]'
                          : completed
                          ? 'text-[#171412]'
                          : 'text-[#8E857B]'
                      }`}
                    >
                      {step}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-8 grid gap-6 border-t border-[#E6DFD3] pt-6 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Customer &amp; Delivery
              </h3>
              <p className="mt-2 text-sm font-semibold text-[#171412]">{order.customer_name}</p>
              <p className="mt-1 text-sm text-[#4A433D]">{order.delivery_address}</p>
              {order.scheduled_for && (
                <p className="mt-1 text-xs font-medium text-[#C2410C]">
                  Scheduled: {order.scheduled_for}
                </p>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Items ({order.items.length})
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between">
                    <span className="text-[#4A433D]">
                      {item.meal_name} × {item.quantity}
                    </span>
                    <span className="font-mono font-medium text-[#171412] tabular-nums">
                      {formatNaira(item.line_total)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-[#F4F0E8] pt-2 text-sm font-bold text-[#171412]">
                <span>Total</span>
                <span className="font-mono text-[#C2410C] tabular-nums">
                  {formatNaira(order.total_amount)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end border-t border-[#E6DFD3] pt-5">
            <a
              href={buildWhatsAppOrderUrl(
                storefront?.settings.whatsapp_number || '2348131909809',
                order
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Message Kitchen on WhatsApp
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
