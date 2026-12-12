import type { Order } from '../types';

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export function buildWhatsAppOrderUrl(whatsappNumber: string, order: Order): string {
  const cleanNumber = whatsappNumber.replace(/\D+/g, '') || '2348131909809';
  const itemLines = order.items
    .map((item) => `- ${item.meal_name} x ${item.quantity}`)
    .join('\n');

  const scheduleLine = order.scheduled_for
    ? `\nScheduled For: ${order.scheduled_for}`
    : '';

  const typeLabel = order.order_type === 'delivery' ? 'Delivery' : 'Pickup';

  const message = [
    "Hello Oga's Kitchen, I just placed an order.",
    '',
    `Order Reference: ${order.order_ref}`,
    `Customer: ${order.customer_name} (${order.customer_phone})`,
    `Order Type: ${typeLabel}${scheduleLine}`,
    order.order_type === 'delivery' ? `Address: ${order.delivery_address}` : null,
    '',
    'Items:',
    itemLines,
    '',
    `Total: ${formatNaira(order.total_amount)}`,
    '',
    'Please confirm my order.',
  ]
    .filter((line) => line !== null)
    .join('\n');

  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

export function formatDateTimeWAT(isoString: string): string {
  try {
    const normalized = isoString.includes('T') ? isoString : isoString.replace(' ', 'T') + 'Z';
    const dt = new Date(normalized);
    return dt.toLocaleString('en-NG', {
      timeZone: 'Africa/Lagos',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}
