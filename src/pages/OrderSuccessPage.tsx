import { CheckCircle2, Copy, MessageCircle, SearchCheck } from 'lucide-react';
import { useState } from 'react';
import type { Order, PublicStorefrontConfig } from '../types';
import { buildWhatsAppOrderUrl, formatNaira } from '../utils/format';

interface OrderSuccessPageProps {
  order: Order;
  storefront: PublicStorefrontConfig | null;
  onTrackOrder: (orderRef: string, phone: string) => void;
  onBackHome: () => void;
}

export function OrderSuccessPage({
  order,
  storefront,
  onTrackOrder,
  onBackHome,
}: OrderSuccessPageProps) {
  const [copied, setCopied] = useState(false);
  const whatsappUrl = buildWhatsAppOrderUrl(
    storefront?.settings.whatsapp_number || '2348131909809',
    order
  );

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(order.order_ref);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>

          <h1 className="mt-4 font-display text-3xl font-bold text-[#171412]">
            Order Received by Oga&apos;s Kitchen
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#4A433D]">
            Your order has been saved in our kitchen queue. Send your order summary via WhatsApp
            for immediate confirmation.
          </p>

          <div className="mt-6 flex items-center gap-3 rounded-xl border border-[#E6DFD3] bg-[#FCFBF8] px-5 py-3">
            <div>
              <p className="text-xs text-[#6B6259]">Order Reference</p>
              <p className="font-mono text-xl font-bold text-[#C2410C] tabular-nums">
                {order.order_ref}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyRef}
              aria-label="Copy order reference"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6DFD3] bg-white px-3 text-xs font-medium text-[#171412] hover:bg-[#F4F0E8]"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="mt-8 border-t border-[#E6DFD3] pt-6">
          <h2 className="font-display text-base font-bold text-[#171412]">Order Summary</h2>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-[#6B6259]">Customer</p>
              <p className="font-medium text-[#171412]">
                {order.customer_name} · {order.customer_phone}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B6259]">Fulfillment &amp; Payment</p>
              <p className="font-medium text-[#171412]">
                {order.order_type === 'delivery' ? 'Delivery' : 'Pickup'} ·{' '}
                {order.payment_method === 'pay_on_delivery' ? 'Pay on Delivery' : 'Pay on Pickup'}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-[#6B6259]">Address</p>
              <p className="font-medium text-[#171412]">{order.delivery_address}</p>
            </div>
            {order.scheduled_for && (
              <div className="sm:col-span-2">
                <p className="text-xs text-[#6B6259]">Scheduled Window</p>
                <p className="font-medium text-[#C2410C]">{order.scheduled_for}</p>
              </div>
            )}
          </div>

          <ul className="mt-5 divide-y divide-[#F4F0E8] border-t border-[#E6DFD3]">
            {order.items.map((item) => (
              <li key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                <span>
                  {item.meal_name} <span className="font-mono text-xs text-[#6B6259]">× {item.quantity}</span>
                </span>
                <span className="font-mono font-medium tabular-nums">
                  {formatNaira(item.line_total)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-3 flex items-center justify-between border-t border-[#E6DFD3] pt-3 text-base font-bold text-[#171412]">
            <span>Total</span>
            <span className="font-mono text-lg text-[#C2410C] tabular-nums">
              {formatNaira(order.total_amount)}
            </span>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Confirm Order on WhatsApp
          </a>
          <button
            type="button"
            onClick={() => onTrackOrder(order.order_ref, order.customer_phone)}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[#171412] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#C2410C]"
          >
            <SearchCheck className="h-4 w-4" aria-hidden="true" />
            Track Order Live
          </button>
        </div>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onBackHome}
            className="text-xs font-medium text-[#6B6259] hover:text-[#171412]"
          >
            Return to Homepage
          </button>
        </div>
      </div>
    </section>
  );
}
