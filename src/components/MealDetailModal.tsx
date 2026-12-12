import { useState } from 'react';
import { Clock, Flame, Minus, Plus, X } from 'lucide-react';
import type { Meal } from '../types';
import { formatNaira } from '../utils/format';
import { DishMedia } from './DishMedia';

interface MealDetailModalProps {
  meal: Meal;
  onClose: () => void;
  onAddToCart: (meal: Meal, quantity: number) => void;
}

export function MealDetailModal({ meal, onClose, onAddToCart }: MealDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  const handleConfirm = () => {
    if (!meal.is_available) return;
    onAddToCart(meal, quantity);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#171412]/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="meal-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-[#FCFBF8] shadow-2xl sm:grid sm:grid-cols-2 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close meal details"
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-[#171412]/75 text-white transition-colors hover:bg-[#171412]"
        >
          <X className="h-4 w-4" />
        </button>

        <DishMedia meal={meal} className="aspect-4/3 w-full sm:aspect-auto sm:h-full" />

        <div className="flex flex-col justify-between overflow-y-auto p-6 sm:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6B6259]">
              <span>{meal.category_name}</span>
              <span aria-hidden="true">·</span>
              <span className={meal.is_available ? 'text-emerald-700' : 'text-red-700'}>
                {meal.is_available ? 'Available Now' : 'Currently Sold Out'}
              </span>
            </div>

            <h2
              id="meal-modal-title"
              className="mt-2 font-display text-2xl font-bold leading-tight text-[#171412]"
            >
              {meal.name}
            </h2>

            <p className="mt-3 font-mono text-2xl font-semibold text-[#C2410C] tabular-nums">
              {formatNaira(meal.price)}
            </p>

            <p className="mt-4 text-sm leading-relaxed text-[#4A433D]">{meal.description}</p>

            <div className="mt-5 flex items-center gap-5 border-t border-[#E6DFD3] pt-4 text-xs font-medium text-[#4A433D]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                Prep {meal.prep_time_mins} mins
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-3.5 w-3.5 text-[#C2410C]" aria-hidden="true" />
                Spice: {meal.spice_level}
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-4 border-t border-[#E6DFD3] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#4A433D]">Quantity</span>
              <div className="flex items-center gap-3 rounded-lg border border-[#E6DFD3] bg-white p-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-9 w-9 items-center justify-center rounded-md text-[#171412] transition-colors hover:bg-[#F4F0E8]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-9 w-9 items-center justify-center rounded-md text-[#171412] transition-colors hover:bg-[#F4F0E8]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={!meal.is_available}
              onClick={handleConfirm}
              className="flex h-12 w-full items-center justify-center rounded-lg bg-[#C2410C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:cursor-not-allowed disabled:bg-[#D6CFC5] disabled:text-[#6B6259]"
            >
              {meal.is_available
                ? `Add to Cart · ${formatNaira(meal.price * quantity)}`
                : 'Unavailable'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
