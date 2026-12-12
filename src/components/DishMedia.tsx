import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import type { Meal } from '../types';

interface DishMediaProps {
  meal: Pick<Meal, 'name' | 'image_url' | 'category_slug' | 'category_name'>;
  className?: string;
}

const CATEGORY_PALETTE: Record<string, { bg: string; accent: string; plate: string }> = {
  'rice-specials': { bg: '#2A1810', accent: '#D97706', plate: '#F5EFE6' },
  'swallow-soups': { bg: '#1B241A', accent: '#C2410C', plate: '#EFE7DA' },
  proteins: { bg: '#261714', accent: '#EA580C', plate: '#F2EAE0' },
  snacks: { bg: '#2A2016', accent: '#D97706', plate: '#F5EFE6' },
  drinks: { bg: '#291319', accent: '#E11D48', plate: '#FAF5F2' },
  combos: { bg: '#1D1815', accent: '#C2410C', plate: '#F5EFE6' },
};

export function DishMedia({ meal, className = '' }: DishMediaProps) {
  const [imgError, setImgError] = useState(false);

  if (meal.image_url && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-[#EFEAE0] ${className}`}>
        <img
          src={meal.image_url}
          alt={`${meal.name} prepared at Oga's Kitchen Calabar`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const palette = CATEGORY_PALETTE[meal.category_slug] ?? {
    bg: '#1F1B18',
    accent: '#C2410C',
    plate: '#F4F0E8',
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden p-6 ${className}`}
      style={{ backgroundColor: palette.bg }}
      aria-label={`${meal.name} — ${meal.category_name}`}
    >
      <svg
        viewBox="0 0 240 160"
        className="h-28 w-44 opacity-95 transition-transform duration-300 group-hover:scale-105"
        aria-hidden="true"
      >
        <ellipse cx="120" cy="112" rx="76" ry="18" fill="rgba(0,0,0,0.35)" />
        <ellipse cx="120" cy="100" rx="72" ry="26" fill={palette.plate} />
        <ellipse cx="120" cy="98" rx="54" ry="17" fill={palette.accent} opacity="0.88" />
        <circle cx="104" cy="96" r="8" fill="#171412" opacity="0.22" />
        <circle cx="132" cy="101" r="10" fill="#FFF7ED" opacity="0.28" />
        <circle cx="120" cy="91" r="6" fill="#FDE68A" opacity="0.45" />
        <path
          d="M95 62 Q100 50 95 38 M120 56 Q125 44 120 32 M145 62 Q150 50 145 38"
          fill="none"
          stroke="#FDE68A"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
      </svg>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-[#F4F0E8]/75">
        <UtensilsCrossed className="h-3 w-3 text-[#D97706]" aria-hidden="true" />
        <span className="truncate max-w-[200px]">{meal.category_name}</span>
      </div>
    </div>
  );
}
