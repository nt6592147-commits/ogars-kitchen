import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Info, X } from 'lucide-react';
import type { CartItem, Category, Meal, Order, PublicStorefrontConfig } from './types';
import { Navbar, type AppRoute } from './components/Navbar';
import { Footer } from './components/Footer';
import { MealDetailModal } from './components/MealDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { AdminPage } from './pages/AdminPage';

const CART_STORAGE_KEY = 'ogas_kitchen_cart_v1';

function pathToRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/admin')) return 'admin';
  if (clean === '/menu') return 'menu';
  if (clean === '/track-order') return 'track';
  if (clean === '/checkout') return 'checkout';
  if (clean === '/order-success') return 'success';
  return 'home';
}

function routeToPath(route: AppRoute): string {
  switch (route) {
    case 'menu':
      return '/menu';
    case 'track':
      return '/track-order';
    case 'checkout':
      return '/checkout';
    case 'success':
      return '/order-success';
    case 'admin':
      return '/admin/';
    default:
      return '/';
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => pathToRoute(window.location.pathname));
  const [storefront, setStorefront] = useState<PublicStorefrontConfig | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null);
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);
  const [trackPrefill, setTrackPrefill] = useState<{ ref: string; phone: string }>({
    ref: '',
    phone: '',
  });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    const onPop = () => {
      setRoute(pathToRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadStoreData = useCallback(async () => {
    try {
      const [storeRes, catRes, mealRes] = await Promise.all([
        fetch('/api/storefront'),
        fetch('/api/categories'),
        fetch('/api/meals'),
      ]);
      const storeJson = (await storeRes.json()) as PublicStorefrontConfig;
      const catJson = (await catRes.json()) as { categories: Category[] };
      const mealJson = (await mealRes.json()) as { meals: Meal[] };

      setStorefront(storeJson);
      setCategories(catJson.categories || []);
      setMeals(mealJson.meals || []);
    } catch {
      showToast('Unable to load menu data from server.', 'error');
    } finally {
      setLoadingStore(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadStoreData();
  }, [loadStoreData]);

  const navigate = useCallback((target: AppRoute, sectionId?: string) => {
    const nextPath = routeToPath(target);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);

    if (sectionId) {
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const addToCart = useCallback(
    (meal: Meal, quantity = 1) => {
      if (!meal.is_available) {
        showToast(`${meal.name} is currently sold out.`, 'error');
        return;
      }
      setCart((prev) => {
        const existing = prev.find((item) => item.meal_id === meal.id);
        if (existing) {
          return prev.map((item) =>
            item.meal_id === meal.id
              ? { ...item, quantity: Math.min(20, item.quantity + quantity) }
              : item
          );
        }
        return [
          ...prev,
          {
            meal_id: meal.id,
            name: meal.name,
            price: meal.price,
            quantity,
            image_url: meal.image_url,
            category_name: meal.category_name,
          },
        ];
      });
      showToast(`Added ${meal.name} to your bag`);
    },
    [showToast]
  );

  const updateCartQty = useCallback((mealId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.meal_id === mealId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeCartItem = useCallback((mealId: number) => {
    setCart((prev) => prev.filter((item) => item.meal_id !== mealId));
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleOrderCreated = (order: Order) => {
    setLatestOrder(order);
    setCart([]);
    navigate('success');
    showToast(`Order ${order.order_ref} confirmed!`);
  };

  const handleTrackSpecificOrder = (ref: string, phone: string) => {
    setTrackPrefill({ ref, phone });
    navigate('track');
  };

  const kitchenStatus = storefront?.kitchen_status;

  return (
    <div className="flex min-h-screen flex-col bg-[#FCFBF8] text-[#171412]">
      {route !== 'admin' && (
        <>
          <Navbar
            currentRoute={route}
            cartCount={cartCount}
            onNavigate={navigate}
            onOpenCart={() => setCartOpen(true)}
          />

          {/* Slim Night Kitchen Mode Status Strip */}
          {kitchenStatus && (
            <div className="border-b border-[#2E2823] bg-[#1D1916] px-4 py-2 text-xs text-[#E6DFD3]">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
                  <span className="font-semibold text-white">
                    Night Kitchen: {kitchenStatus.status_label}
                  </span>
                  <span aria-hidden="true" className="text-[#6B6259]">
                    ·
                  </span>
                  <span className="text-[#D6CFC5]">{kitchenStatus.reason}</span>
                </div>
                <span className="font-mono text-[11px] text-[#A89F95] tabular-nums">
                  Calabar {kitchenStatus.current_wat_time}
                </span>
              </div>
            </div>
          )}
        </>
      )}

      <div className="flex-1">
        {route === 'home' && (
          <HomePage
            meals={meals}
            storefront={storefront}
            loading={loadingStore}
            onNavigate={navigate}
            onSelectMeal={(meal) => setSelectedMeal(meal)}
            onQuickAdd={(meal) => addToCart(meal, 1)}
          />
        )}

        {route === 'menu' && (
          <MenuPage
            categories={categories}
            meals={meals}
            loading={loadingStore}
            onSelectMeal={(meal) => setSelectedMeal(meal)}
            onQuickAdd={(meal) => addToCart(meal, 1)}
          />
        )}

        {route === 'checkout' && (
          <CheckoutPage
            items={cart}
            storefront={storefront}
            onBackToMenu={() => navigate('menu')}
            onOrderCreated={handleOrderCreated}
            onToast={showToast}
          />
        )}

        {route === 'success' && latestOrder && (
          <OrderSuccessPage
            order={latestOrder}
            storefront={storefront}
            onTrackOrder={handleTrackSpecificOrder}
            onBackHome={() => navigate('home')}
          />
        )}

        {route === 'success' && !latestOrder && (
          <TrackOrderPage storefront={storefront} />
        )}

        {route === 'track' && (
          <TrackOrderPage
            initialRef={trackPrefill.ref}
            initialPhone={trackPrefill.phone}
            storefront={storefront}
          />
        )}

        {route === 'admin' && (
          <AdminPage
            categories={categories}
            storefront={storefront}
            onExitAdmin={() => navigate('home')}
            onStoreDataChanged={loadStoreData}
            onToast={showToast}
          />
        )}
      </div>

      {route !== 'admin' && <Footer storefront={storefront} onNavigate={navigate} />}

      <CartDrawer
        open={cartOpen}
        items={cart}
        storefront={storefront}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onCheckout={() => navigate('checkout')}
        onExploreMenu={() => navigate('menu')}
      />

      {selectedMeal && (
        <MealDetailModal
          meal={selectedMeal}
          onClose={() => setSelectedMeal(null)}
          onAddToCart={addToCart}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-[#E6DFD3] bg-[#171412] text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <Info className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
