import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem, PublicStorefrontConfig } from '../types';
import { formatNaira } from '../utils/format';
import { DishMedia } from './DishMedia';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  storefront: PublicStorefrontConfig | null;
  onClose: () => void;
  onUpdateQty: (mealId: number, delta: number) => void;
  onRemoveItem: (mealId: number) => void;
  onCheckout: () => void;
  onExploreMenu: () => void;
}

export function CartDrawer({
  open,
  items,
  storefront,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  onExploreMenu,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = storefront?.settings.delivery_enabled ? storefront.settings.delivery_fee : 0;
  const minimumOrder = storefront?.settings.minimum_order ?? 2500;
  const total = subtotal + (items.length > 0 ? deliveryFee : 0);
  const belowMinimum = items.length > 0 && subtotal < minimumOrder;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#171412]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-[#FCFBF8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E6DFD3] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#C2410C]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#171412]">Your Order Bag</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#4A433D] hover:bg-[#F4F0E8] hover:text-[#171412]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-12 w-12 text-[#C2410C]/40" aria-hidden="true" />
              <h3 className="mt-4 font-display text-lg font-bold text-[#171412]">
                Your bag is empty
              </h3>
              <p className="mt-1.5 max-w-xs text-sm text-[#4A433D]">
                Add smoky Jollof rice, Calabar Afang soup, or grilled proteins from the menu to get
                started.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExploreMenu();
                }}
                className="mt-6 inline-flex h-11 items-center rounded-lg bg-[#C2410C] px-5 text-sm font-semibold text-white hover:bg-[#9A3412]"
              >
                Explore Our Menu
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6DFD3]">
              {items.map((item) => (
                <li key={item.meal_id} className="flex gap-3.5 py-4">
                  <DishMedia
                    meal={{
                      name: item.name,
                      image_url: item.image_url,
                      category_name: item.category_name,
                      category_slug: 'combos',
                    }}
                    className="h-20 w-20 shrink-0 rounded-lg"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#171412]">{item.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-[#6B6259] tabular-nums">
                          {formatNaira(item.price)} each
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.meal_id)}
                        aria-label={`Remove ${item.name} from bag`}
                        className="p-1 text-[#8E857B] hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2 rounded-lg border border-[#E6DFD3] bg-white p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.meal_id, -1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#171412] hover:bg-[#F4F0E8]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.meal_id, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-[#171412] hover:bg-[#F4F0E8]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#171412] tabular-nums">
                        {formatNaira(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E6DFD3] bg-white px-5 py-5">
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-[#4A433D]">
                <span>Subtotal</span>
                <span className="font-mono font-medium text-[#171412] tabular-nums">
                  {formatNaira(subtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#4A433D]">
                <span>Estimated Delivery Fee</span>
                <span className="font-mono font-medium text-[#171412] tabular-nums">
                  {formatNaira(deliveryFee)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-[#F4F0E8] pt-2 text-base font-bold text-[#171412]">
                <span>Total (Delivery)</span>
                <span className="font-mono text-[#C2410C] tabular-nums">{formatNaira(total)}</span>
              </div>
            </div>

            {belowMinimum && (
              <p className="mt-3 text-xs font-medium text-amber-800">
                Add {formatNaira(minimumOrder - subtotal)} more to meet the{' '}
                {formatNaira(minimumOrder)} minimum order.
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onExploreMenu();
                }}
                className="flex h-11 items-center justify-center rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] text-xs font-semibold text-[#171412] hover:bg-[#F4F0E8]"
              >
                Continue Shopping
              </button>
              <button
                type="button"
                disabled={belowMinimum}
                onClick={() => {
                  onClose();
                  onCheckout();
                }}
                className="flex h-11 items-center justify-center rounded-lg bg-[#C2410C] text-xs font-semibold text-white hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:bg-[#D6CFC5] disabled:text-[#6B6259]"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
