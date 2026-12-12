import { useState, type FormEvent } from 'react';
import { ArrowLeft, CalendarClock, Loader2, MapPin, Store, Truck } from 'lucide-react';
import type { CartItem, Order, OrderType, PaymentMethod, PublicStorefrontConfig } from '../types';
import { formatNaira } from '../utils/format';

interface CheckoutPageProps {
  items: CartItem[];
  storefront: PublicStorefrontConfig | null;
  onBackToMenu: () => void;
  onOrderCreated: (order: Order) => void;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

const SCHEDULE_WINDOWS = [
  'Next Open Service · 4:30 PM – 5:30 PM',
  'Next Open Service · 6:00 PM – 7:00 PM',
  'Next Open Service · 7:30 PM – 8:30 PM',
  'Next Open Service · 9:00 PM – 10:00 PM',
  'Late Night · 10:30 PM – 11:30 PM',
];

export function CheckoutPage({
  items,
  storefront,
  onBackToMenu,
  onOrderCreated,
  onToast,
}: CheckoutPageProps) {
  const settings = storefront?.settings;
  const kitchenStatus = storefront?.kitchen_status;
  const deliveryEnabled = settings?.delivery_enabled ?? true;
  const isKitchenOpen = kitchenStatus?.can_order_now ?? true;
  const canSchedule = kitchenStatus?.can_schedule ?? true;

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [orderType, setOrderType] = useState<OrderType>(deliveryEnabled ? 'delivery' : 'pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [scheduleEnabled, setScheduleEnabled] = useState(!isKitchenOpen && canSchedule);
  const [scheduledFor, setScheduledFor] = useState(SCHEDULE_WINDOWS[1]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = orderType === 'delivery' && deliveryEnabled ? settings?.delivery_fee ?? 1200 : 0;
  const total = subtotal + deliveryFee;
  const paymentMethod: PaymentMethod = orderType === 'delivery' ? 'pay_on_delivery' : 'pay_on_pickup';
  const orderingBlocked = !isKitchenOpen && !canSchedule;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (items.length === 0) {
      setErrorMsg('Your cart is empty.');
      return;
    }
    if (orderingBlocked) {
      setErrorMsg('Ordering is currently paused by the kitchen.');
      return;
    }
    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (customerPhone.replace(/\D+/g, '').length < 7) {
      setErrorMsg('Please enter a valid phone number.');
      return;
    }
    if (orderType === 'delivery' && deliveryAddress.trim().length < 5) {
      setErrorMsg('Please enter your delivery address in Calabar.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          customer_email: customerEmail.trim(),
          delivery_address: deliveryAddress.trim(),
          delivery_notes: deliveryNotes.trim(),
          order_type: orderType,
          payment_method: paymentMethod,
          scheduled_for: !isKitchenOpen || scheduleEnabled ? scheduledFor : null,
          items: items.map((i) => ({ meal_id: i.meal_id, quantity: i.quantity })),
        }),
      });

      const data = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok || !data.order) {
        const msg = data.error || 'Could not submit order.';
        setErrorMsg(msg);
        onToast(msg, 'error');
        return;
      }

      onOrderCreated(data.order);
    } catch {
      setErrorMsg('Network error submitting your order. Please try again.');
      onToast('Network error submitting your order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-[#171412]">Your bag is empty</h1>
        <p className="mt-2 text-sm text-[#4A433D]">
          Add meals from Oga&apos;s Kitchen menu before checking out.
        </p>
        <button
          type="button"
          onClick={onBackToMenu}
          className="mt-6 inline-flex h-11 items-center rounded-lg bg-[#C2410C] px-5 text-sm font-semibold text-white hover:bg-[#9A3412]"
        >
          Return to Menu
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <button
        type="button"
        onClick={onBackToMenu}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A433D] hover:text-[#171412]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Menu
      </button>

      <div className="mt-4 border-b border-[#E6DFD3] pb-5">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#171412]">
          Complete Your Order
        </h1>
        <p className="mt-1.5 text-sm text-[#4A433D]">
          Demonstration checkout · Orders are saved to the kitchen database with instant WhatsApp
          confirmation.
        </p>
      </div>

      {!isKitchenOpen && (
        <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">
            {kitchenStatus?.status_label}: {kitchenStatus?.reason}
          </p>
          {canSchedule ? (
            <p className="mt-1 text-xs text-amber-900">
              Scheduled Night Kitchen ordering is active — choose an evening delivery/pickup window
              below to reserve your meal.
            </p>
          ) : (
            <p className="mt-1 text-xs text-amber-900">
              Scheduled orders are currently disabled while the kitchen is paused.
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Left Form Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Order Type */}
          <div className="rounded-xl border border-[#E6DFD3] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#171412]">1. Fulfillment Option</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={!deliveryEnabled}
                onClick={() => setOrderType('delivery')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                  orderType === 'delivery'
                    ? 'border-[#C2410C] bg-[#C2410C]/5'
                    : 'border-[#E6DFD3] hover:bg-[#FCFBF8]'
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#C2410C]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#171412]">Calabar Delivery</p>
                  <p className="mt-0.5 text-xs text-[#4A433D]">
                    {deliveryEnabled
                      ? `Delivered to your address · ${formatNaira(settings?.delivery_fee ?? 1200)}`
                      : 'Temporarily unavailable'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setOrderType('pickup')}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                  orderType === 'pickup'
                    ? 'border-[#C2410C] bg-[#C2410C]/5'
                    : 'border-[#E6DFD3] hover:bg-[#FCFBF8]'
                }`}
              >
                <Store className="mt-0.5 h-5 w-5 shrink-0 text-[#C2410C]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#171412]">Counter Pickup</p>
                  <p className="mt-0.5 text-xs text-[#4A433D]">
                    Collect at 226 MCC Road · Free
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Customer Details */}
          <div className="rounded-xl border border-[#E6DFD3] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#171412]">2. Customer Details</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cust-name" className="block text-xs font-semibold text-[#4A433D]">
                  Full Name *
                </label>
                <input
                  id="cust-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Ekaette Bassey"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cust-phone" className="block text-xs font-semibold text-[#4A433D]">
                  Phone Number (WhatsApp) *
                </label>
                <input
                  id="cust-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 08031234567"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="cust-email" className="block text-xs font-semibold text-[#4A433D]">
                  Email Address (Optional)
                </label>
                <input
                  id="cust-email"
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
                />
              </div>

              {orderType === 'delivery' ? (
                <div className="sm:col-span-2">
                  <label htmlFor="cust-addr" className="block text-xs font-semibold text-[#4A433D]">
                    Calabar Delivery Address *
                  </label>
                  <input
                    id="cust-addr"
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Street name, house number, and landmark in Calabar"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
                  />
                </div>
              ) : (
                <div className="sm:col-span-2 flex items-start gap-2.5 rounded-lg bg-[#F4F0E8] p-3.5 text-xs text-[#4A433D]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C2410C]" aria-hidden="true" />
                  <span>
                    Pickup Location: <strong>{settings?.address}</strong>
                  </span>
                </div>
              )}

              <div className="sm:col-span-2">
                <label htmlFor="cust-notes" className="block text-xs font-semibold text-[#4A433D]">
                  Additional Instructions (Optional)
                </label>
                <textarea
                  id="cust-notes"
                  rows={2}
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="Gate code, spice preference, or call on arrival"
                  className="mt-1.5 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] p-3 text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Night Kitchen Scheduling & Payment */}
          <div className="rounded-xl border border-[#E6DFD3] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#171412]">
              3. Timing &amp; Payment Method
            </h2>

            {canSchedule && (
              <div className="mt-4 rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] p-4">
                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#171412]">
                    <CalendarClock className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
                    Schedule for a specific Night Kitchen window
                  </span>
                  <input
                    type="checkbox"
                    checked={!isKitchenOpen ? true : scheduleEnabled}
                    disabled={!isKitchenOpen}
                    onChange={(e) => setScheduleEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#C2410C]"
                  />
                </label>

                {(!isKitchenOpen || scheduleEnabled) && (
                  <div className="mt-3">
                    <label htmlFor="schedule-slot" className="block text-xs text-[#4A433D]">
                      Select Evening Window (WAT)
                    </label>
                    <select
                      id="schedule-slot"
                      value={scheduledFor}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DFD3] bg-white px-3 text-sm text-[#171412] focus:border-[#C2410C] focus:outline-none"
                    >
                      {SCHEDULE_WINDOWS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] p-4">
              <p className="text-sm font-semibold text-[#171412]">
                {orderType === 'delivery' ? 'Pay on Delivery (Cash or Transfer)' : 'Pay on Pickup at Counter'}
              </p>
              <p className="mt-1 text-xs text-[#4A433D]">
                Demo Notice: Online card gateways are intentionally omitted in this demonstration.
                Payment is settled upon delivery or pickup.
              </p>
            </div>
          </div>
        </div>

        {/* Right Summary Column */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-xl border border-[#E6DFD3] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#171412]">Order Summary</h2>
            <ul className="mt-4 divide-y divide-[#F4F0E8]">
              {items.map((item) => (
                <li key={item.meal_id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-medium text-[#171412]">
                      {item.name}{' '}
                      <span className="font-mono text-xs text-[#6B6259]">× {item.quantity}</span>
                    </p>
                  </div>
                  <span className="font-mono font-medium text-[#171412] tabular-nums">
                    {formatNaira(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2 border-t border-[#E6DFD3] pt-4 text-sm">
              <div className="flex items-center justify-between text-[#4A433D]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatNaira(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#4A433D]">
                <span>{orderType === 'delivery' ? 'Delivery Fee' : 'Pickup Fee'}</span>
                <span className="font-mono tabular-nums">{formatNaira(deliveryFee)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-[#E6DFD3] pt-3 text-base font-bold text-[#171412]">
                <span>Total Amount</span>
                <span className="font-mono text-lg text-[#C2410C] tabular-nums">
                  {formatNaira(total)}
                </span>
              </div>
            </div>

            {errorMsg && (
              <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || orderingBlocked}
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#C2410C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:bg-[#D6CFC5] disabled:text-[#6B6259]"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {submitting ? 'Submitting Order...' : `Place Order · ${formatNaira(total)}`}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
