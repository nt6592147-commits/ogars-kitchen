import { useMemo, useState } from 'react';
import { Plus, Search, UtensilsCrossed } from 'lucide-react';
import type { Category, Meal } from '../types';
import { formatNaira } from '../utils/format';
import { DishMedia } from '../components/DishMedia';

interface MenuPageProps {
  categories: Category[];
  meals: Meal[];
  loading: boolean;
  onSelectMeal: (meal: Meal) => void;
  onQuickAdd: (meal: Meal) => void;
}

export function MenuPage({
  categories,
  meals,
  loading,
  onSelectMeal,
  onQuickAdd,
}: MenuPageProps) {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);

  const filteredMeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return meals.filter((meal) => {
      if (activeCategory !== 'all' && meal.category_slug !== activeCategory) return false;
      if (availableOnly && !meal.is_available) return false;
      if (q) {
        const hay = `${meal.name} ${meal.description} ${meal.category_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [meals, activeCategory, searchQuery, availableOnly]);

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="border-b border-[#E6DFD3] pb-6">
        <p className="text-xs font-semibold tracking-wide text-[#C2410C]">
          Oga&apos;s Kitchen Menu · Demonstration Offerings
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-[#171412] sm:text-4xl">
          Explore Nigerian Dishes
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#4A433D]">
          Browse sample rice specials, Cross River soups, char-grilled proteins, snacks, drinks, and
          combo platters. Click any meal for full details or add directly to your bag.
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#F4F0E8] p-1.5">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === 'all'
                ? 'bg-white text-[#171412] shadow-xs'
                : 'text-[#4A433D] hover:text-[#171412]'
            }`}
          >
            All Meals
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.slug)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === cat.slug
                  ? 'bg-white text-[#171412] shadow-xs'
                  : 'text-[#4A433D] hover:text-[#171412]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6259]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search jollof, afang, chicken..."
              aria-label="Search menu dishes"
              className="h-10 w-full rounded-lg border border-[#E6DFD3] bg-white pl-9 pr-3 text-sm text-[#171412] placeholder:text-[#8E857B] focus:border-[#C2410C] focus:outline-none"
            />
          </div>

          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#E6DFD3] bg-white px-3 text-xs font-medium text-[#4A433D]">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="h-4 w-4 accent-[#C2410C]"
            />
            <span className="whitespace-nowrap">Available only</span>
          </label>
        </div>
      </div>

      {/* Meals Grid */}
      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="h-80 animate-pulse rounded-xl border border-[#E6DFD3] bg-[#F4F0E8]" />
          ))}
        </div>
      ) : filteredMeals.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-2xl border border-[#E6DFD3] bg-white px-6 py-16 text-center">
          <UtensilsCrossed className="h-10 w-10 text-[#C2410C]/60" aria-hidden="true" />
          <h2 className="mt-4 font-display text-xl font-bold text-[#171412]">
            No dishes match your filter
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-[#4A433D]">
            Try clearing your search term or switching back to All Meals to explore the full Oga&apos;s
            Kitchen menu.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setSearchQuery('');
              setAvailableOnly(false);
            }}
            className="mt-5 inline-flex h-10 items-center rounded-lg bg-[#C2410C] px-4 text-xs font-semibold text-white hover:bg-[#9A3412]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredMeals.map((meal) => (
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
                    <span>{meal.spice_level}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        meal.is_available ? 'font-medium text-emerald-700' : 'font-medium text-red-700'
                      }
                    >
                      {meal.is_available ? 'Available' : 'Sold Out'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectMeal(meal)}
                    className="mt-1.5 block text-left"
                  >
                    <h2 className="font-display text-lg font-bold text-[#171412] transition-colors group-hover:text-[#C2410C]">
                      {meal.name}
                    </h2>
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
  );
}
