import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Clock,
  Edit3,
  Eye,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type {
  Category,
  ManualKitchenStatus,
  Meal,
  OpeningHour,
  Order,
  OrderStatus,
  PublicStorefrontConfig,
  RestaurantSettings,
  SalesSummary,
} from '../types';
import { formatDateTimeWAT, formatNaira } from '../utils/format';
import { DishMedia } from '../components/DishMedia';

interface AdminPageProps {
  categories: Category[];
  storefront: PublicStorefrontConfig | null;
  onExitAdmin: () => void;
  onStoreDataChanged: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

type AdminTab = 'overview' | 'orders' | 'menu' | 'settings';

const ORDER_STATUS_LIST: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function getStatusColorClass(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
      return 'text-emerald-700';
    case 'Cancelled':
      return 'text-red-700';
    case 'Pending':
      return 'text-amber-700';
    default:
      return 'text-[#C2410C]';
  }
}

export function AdminPage({
  categories,
  storefront,
  onExitAdmin,
  onStoreDataChanged,
  onToast,
}: AdminPageProps) {
  // Keep admin token strictly in React memory (never localStorage)
  const [token, setToken] = useState<string>('');
  const [adminUser, setAdminUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [authStatus, setAuthStatus] = useState<{
    needs_setup: boolean;
    env_override: boolean;
    admin_email_hint: string;
  } | null>(null);

  // Login / Claim form state
  const [authName, setAuthName] = useState("Oga's Kitchen Owner");
  const [authEmail, setAuthEmail] = useState('admin@ogaskitchen.ng');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard tabs & data
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Orders filter state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [orderDateFilter, setOrderDateFilter] = useState<string>('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Meal editor modal state
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [showMealModal, setShowMealModal] = useState(false);
  const [mealForm, setMealForm] = useState({
    name: '',
    category_id: categories[0]?.id || 1,
    price: '3500',
    description: '',
    image_url: '',
    is_available: true,
    is_featured: false,
    prep_time_mins: '20',
    spice_level: 'Medium' as Meal['spice_level'],
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingMeal, setSavingMeal] = useState(false);

  // Settings + Night Kitchen Hours form state
  const [settingsForm, setSettingsForm] = useState<RestaurantSettings | null>(null);
  const [hoursForm, setHoursForm] = useState<OpeningHour[]>([]);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (storefront) {
      setSettingsForm(storefront.settings);
      setHoursForm(storefront.opening_hours);
    }
  }, [storefront]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((data: { needs_setup: boolean; env_override: boolean; admin_email_hint: string }) => {
        if (!active) return;
        setAuthStatus(data);
        if (data.admin_email_hint) {
          setAuthEmail(data.admin_email_hint);
        }
      })
      .catch(() => {
        if (active) setAuthStatus({ needs_setup: false, env_override: false, admin_email_hint: 'admin@ogaskitchen.ng' });
      });
    return () => {
      active = false;
    };
  }, []);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const loadAdminData = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const orderParams = new URLSearchParams();
      if (orderStatusFilter !== 'All') orderParams.set('status', orderStatusFilter);
      if (orderSearch.trim()) orderParams.set('q', orderSearch.trim());
      if (orderDateFilter) orderParams.set('date', orderDateFilter);

      const [dashRes, ordersRes, mealsRes] = await Promise.all([
        fetch('/api/admin/dashboard', { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/admin/orders?${orderParams.toString()}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/meals'),
      ]);

      if (dashRes.status === 401 || ordersRes.status === 401) {
        setToken('');
        setAdminUser(null);
        onToast('Session expired. Please sign in again.', 'error');
        return;
      }

      const dashJson = (await dashRes.json()) as SalesSummary;
      const ordersJson = (await ordersRes.json()) as { orders: Order[] };
      const mealsJson = (await mealsRes.json()) as { meals: Meal[] };

      setSummary(dashJson);
      setOrders(ordersJson.orders || []);
      setMeals(mealsJson.meals || []);
    } catch {
      onToast('Failed to load admin data.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [token, orderStatusFilter, orderSearch, orderDateFilter, onToast]);

  useEffect(() => {
    if (token) {
      void loadAdminData();
    }
  }, [token, loadAdminData]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = authStatus?.needs_setup ? '/api/admin/auth/claim' : '/api/admin/auth/login';
      const payload = authStatus?.needs_setup
        ? { name: authName, email: authEmail, password: authPassword }
        : { email: authEmail, password: authPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        token?: string;
        admin?: { name: string; email: string; role: string };
        error?: string;
      };

      if (!res.ok || !data.token || !data.admin) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }

      setToken(data.token);
      setAdminUser(data.admin);
      setAuthPassword('');
      setAuthStatus((prev) => (prev ? { ...prev, needs_setup: false } : prev));
      onToast(`Signed in as ${data.admin.name}`);
    } catch {
      setAuthError('Network error during sign-in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, newStatus: OrderStatus) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: newStatus }),
      });
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        onToast(data.error || 'Could not update order status.', 'error');
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order! : o)));
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(data.order);
      }
      onToast(`Order ${data.order.order_ref} updated to ${newStatus}`);
      void loadAdminData();
    } catch {
      onToast('Network error updating order.', 'error');
    }
  };

  const openCreateMealModal = () => {
    setEditingMeal(null);
    setMealForm({
      name: '',
      category_id: categories[0]?.id || 1,
      price: '3500',
      description: '',
      image_url: '',
      is_available: true,
      is_featured: false,
      prep_time_mins: '20',
      spice_level: 'Medium',
    });
    setShowMealModal(true);
  };

  const openEditMealModal = (meal: Meal) => {
    setEditingMeal(meal);
    setMealForm({
      name: meal.name,
      category_id: meal.category_id,
      price: String(meal.price),
      description: meal.description,
      image_url: meal.image_url,
      is_available: meal.is_available,
      is_featured: meal.is_featured,
      prep_time_mins: String(meal.prep_time_mins),
      spice_level: meal.spice_level,
    });
    setShowMealModal(true);
  };

  const handleMealImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onToast('Please upload a PNG, JPG, or WebP image.', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      onToast('Image must be 3 MB or smaller.', 'error');
      return;
    }

    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('File read failed'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ data_url: dataUrl }),
      });
      const data = (await res.json()) as { image_url?: string; error?: string };
      if (!res.ok || !data.image_url) {
        onToast(data.error || 'Image upload failed.', 'error');
        return;
      }
      setMealForm((prev) => ({ ...prev, image_url: data.image_url! }));
      onToast('Food photograph uploaded.');
    } catch {
      onToast('Unable to upload image.', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveMeal = async (e: FormEvent) => {
    e.preventDefault();
    setSavingMeal(true);
    try {
      const payload = {
        name: mealForm.name.trim(),
        category_id: Number(mealForm.category_id),
        price: Number(mealForm.price),
        description: mealForm.description.trim(),
        image_url: mealForm.image_url.trim(),
        is_available: mealForm.is_available,
        is_featured: mealForm.is_featured,
        prep_time_mins: Number(mealForm.prep_time_mins) || 20,
        spice_level: mealForm.spice_level,
      };

      const url = editingMeal ? `/api/admin/meals/${editingMeal.id}` : '/api/admin/meals';
      const method = editingMeal ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { meal?: Meal; error?: string };
      if (!res.ok || !data.meal) {
        onToast(data.error || 'Unable to save meal.', 'error');
        return;
      }

      setShowMealModal(false);
      onToast(editingMeal ? `Updated ${data.meal.name}` : `Added ${data.meal.name} to menu`);
      await Promise.all([loadAdminData(), onStoreDataChanged()]);
    } catch {
      onToast('Network error saving meal.', 'error');
    } finally {
      setSavingMeal(false);
    }
  };

  const handleToggleMealField = async (meal: Meal, field: 'is_available' | 'is_featured') => {
    try {
      const res = await fetch(`/api/admin/meals/${meal.id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ [field]: !meal[field] }),
      });
      if (!res.ok) {
        onToast('Unable to update meal.', 'error');
        return;
      }
      await Promise.all([loadAdminData(), onStoreDataChanged()]);
      onToast(`Updated ${meal.name}`);
    } catch {
      onToast('Network error updating meal.', 'error');
    }
  };

  const handleDeleteMeal = async (meal: Meal) => {
    try {
      const res = await fetch(`/api/admin/meals/${meal.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        onToast('Unable to delete meal.', 'error');
        return;
      }
      await Promise.all([loadAdminData(), onStoreDataChanged()]);
      onToast(`Removed ${meal.name}`);
    } catch {
      onToast('Network error deleting meal.', 'error');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({
          settings: settingsForm,
          opening_hours: hoursForm,
        }),
      });
      if (!res.ok) {
        onToast('Could not save settings.', 'error');
        return;
      }
      await onStoreDataChanged();
      onToast('Restaurant settings & Night Kitchen hours updated.');
    } catch {
      onToast('Network error saving settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const maxChartRevenue = useMemo(() => {
    if (!summary?.daily_revenue.length) return 10000;
    return Math.max(10000, ...summary.daily_revenue.map((d) => d.revenue));
  }, [summary]);

  // ==========================================
  // UNAUTHENTICATED LOGIN / FIRST-RUN CLAIM GATE
  // ==========================================
  if (!token || !adminUser) {
    const isClaim = Boolean(authStatus?.needs_setup);

    return (
      <section className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
        <button
          type="button"
          onClick={onExitAdmin}
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#4A433D] hover:text-[#171412]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Oga&apos;s Kitchen Storefront
        </button>

        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-wide text-[#C2410C]">
            Restaurant Admin Portal
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-[#171412]">
            {isClaim ? 'Initialize Admin Access' : 'Sign In to Kitchen Dashboard'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#4A433D]">
            {isClaim
              ? 'First-time setup: create the administrator password for Oga’s Kitchen. Public registration locks permanently once claimed.'
              : 'Enter your administrator credentials to manage Calabar orders, menu items, and Night Kitchen hours.'}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
            {isClaim && (
              <div>
                <label htmlFor="admin-name" className="block text-xs font-semibold text-[#4A433D]">
                  Owner / Manager Name
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-[#4A433D]">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-xs font-semibold text-[#4A433D]">
                {isClaim ? 'Create Password (min. 6 chars)' : 'Password'}
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 h-11 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm text-[#171412] focus:border-[#C2410C] focus:bg-white focus:outline-none"
              />
            </div>

            {authError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#C2410C] text-sm font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:opacity-60"
            >
              {authLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {isClaim ? 'Claim Admin Account & Enter' : 'Sign In'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  // ==========================================
  // AUTHENTICATED ADMIN WORKSPACE
  // ==========================================
  return (
    <div className="min-h-[85vh] bg-[#FCFBF8]">
      {/* Admin Workspace Top Bar */}
      <div className="border-b border-[#E6DFD3] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 text-xs text-[#6B6259]">
            <span className="font-display text-sm font-bold text-[#171412]">Oga&apos;s Kitchen</span>
            <span aria-hidden="true">/</span>
            <span>Admin</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium capitalize text-[#C2410C]">{activeTab}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-xs font-medium text-[#171412] hover:bg-[#F4F0E8] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Storefront
            </button>
            <button
              type="button"
              onClick={() => {
                setToken('');
                setAdminUser(null);
                onToast('Signed out of admin dashboard.');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171412] px-3 text-xs font-medium text-white hover:bg-[#C2410C] whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
        {/* Sidebar Navigation */}
        <aside className="border-b border-[#E6DFD3] bg-white lg:min-h-[calc(100vh-8rem)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
          <div className="flex gap-1 overflow-x-auto p-3 lg:flex-col lg:p-4">
            {[
              { id: 'overview' as AdminTab, label: 'Sales & Overview', icon: LayoutDashboard },
              { id: 'orders' as AdminTab, label: 'Order Queue', icon: ShoppingBag },
              { id: 'menu' as AdminTab, label: 'Menu & Photos', icon: UtensilsCrossed },
              { id: 'settings' as AdminTab, label: 'Night Kitchen & Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex h-10 items-center gap-2.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#C2410C] text-white'
                      : 'text-[#4A433D] hover:bg-[#F4F0E8] hover:text-[#171412]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {storefront?.kitchen_status && (
            <div className="hidden border-t border-[#E6DFD3] p-4 lg:block">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6259]">
                Night Kitchen Mode
              </p>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm font-bold text-[#171412]">
                <Moon className="h-4 w-4 text-[#D97706]" aria-hidden="true" />
                {storefront.kitchen_status.status_label}
              </p>
              <p className="mt-1 text-xs text-[#4A433D]">
                {storefront.kitchen_status.today_hours}
              </p>
            </div>
          )}
        </aside>

        {/* Main Admin Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {loadingData && !summary ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 animate-pulse rounded-xl border border-[#E6DFD3] bg-[#F4F0E8]" />
              ))}
            </div>
          ) : null}

          {/* TAB 1: OVERVIEW & SALES ANALYTICS */}
          {activeTab === 'overview' && summary && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#171412]">
                  Kitchen Overview &amp; Sales Summary
                </h1>
                <p className="mt-1 text-xs text-[#6B6259]">
                  Metrics include live test orders alongside initial demonstration records.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {[
                  { label: 'Total Orders', value: String(summary.total_orders), sub: `${summary.today_orders} placed today` },
                  { label: 'Pending Orders', value: String(summary.pending_orders), sub: 'Awaiting confirmation' },
                  { label: 'Completed Orders', value: String(summary.completed_orders), sub: 'Delivered orders' },
                  { label: 'Total Sales', value: formatNaira(summary.total_sales), sub: `7d: ${formatNaira(summary.weekly_sales)}` },
                  { label: 'Available Meals', value: String(summary.available_meals), sub: `Monthly: ${formatNaira(summary.monthly_sales)}` },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-[#E6DFD3] bg-white p-4">
                    <p className="text-xs font-medium text-[#6B6259]">{kpi.label}</p>
                    <p className="mt-1.5 font-mono text-2xl font-bold text-[#171412] tabular-nums">
                      {kpi.value}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#6B6259] tabular-nums">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                {/* 7-Day Revenue Bar Chart */}
                <div className="rounded-xl border border-[#E6DFD3] bg-white p-5 lg:col-span-7">
                  <div className="flex items-center justify-between border-b border-[#F4F0E8] pb-3">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
                      <h2 className="font-display text-base font-bold text-[#171412]">
                        7-Day Sales Revenue (₦)
                      </h2>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#C2410C] tabular-nums">
                      Weekly: {formatNaira(summary.weekly_sales)}
                    </span>
                  </div>

                  <div className="mt-6 flex h-52 items-end gap-3">
                    {summary.daily_revenue.map((day) => {
                      const heightPct = Math.max(8, Math.round((day.revenue / maxChartRevenue) * 100));
                      return (
                        <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
                          <span className="font-mono text-[10px] text-[#4A433D] tabular-nums">
                            {day.revenue > 0 ? `${Math.round(day.revenue / 1000)}k` : '0'}
                          </span>
                          <div className="flex h-36 w-full items-end rounded-md bg-[#F4F0E8] p-1">
                            <div
                              className="w-full rounded-sm bg-[#C2410C] transition-all duration-300"
                              style={{ height: `${heightPct}%` }}
                              title={`${day.label}: ${formatNaira(day.revenue)} (${day.orders} orders)`}
                            />
                          </div>
                          <span className="text-xs font-medium text-[#4A433D]">{day.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Top Ordered Meals */}
                <div className="rounded-xl border border-[#E6DFD3] bg-white p-5 lg:col-span-5">
                  <h2 className="border-b border-[#F4F0E8] pb-3 font-display text-base font-bold text-[#171412]">
                    Most Ordered Dishes
                  </h2>
                  {summary.top_meals.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#6B6259]">No orders recorded yet.</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-[#F4F0E8]">
                      {summary.top_meals.map((item) => (
                        <li key={item.meal_name} className="flex items-center justify-between py-3 text-sm">
                          <div className="min-w-0 pr-3">
                            <p className="truncate font-medium text-[#171412]">{item.meal_name}</p>
                            <p className="font-mono text-xs text-[#6B6259] tabular-nums">
                              {item.quantity} portions sold
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[#171412] tabular-nums">
                            {formatNaira(item.revenue)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Recent Transactions */}
              <div className="rounded-xl border border-[#E6DFD3] bg-white p-5">
                <div className="flex items-center justify-between border-b border-[#F4F0E8] pb-3">
                  <h2 className="font-display text-base font-bold text-[#171412]">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-[#C2410C] hover:underline"
                  >
                    Manage all orders
                  </button>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E6DFD3] text-[#6B6259]">
                        <th className="py-2.5 pr-4 font-semibold">Reference</th>
                        <th className="py-2.5 pr-4 font-semibold">Customer</th>
                        <th className="py-2.5 pr-4 font-semibold">Type</th>
                        <th className="py-2.5 pr-4 font-semibold">Status</th>
                        <th className="py-2.5 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4F0E8]">
                      {summary.recent_orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#FCFBF8]">
                          <td className="py-3 pr-4 font-mono font-semibold text-[#171412] tabular-nums">
                            {ord.order_ref}
                          </td>
                          <td className="py-3 pr-4 text-[#4A433D]">{ord.customer_name}</td>
                          <td className="py-3 pr-4 capitalize text-[#4A433D]">{ord.order_type}</td>
                          <td className={`py-3 pr-4 font-semibold ${getStatusColorClass(ord.status)}`}>
                            {ord.status}
                          </td>
                          <td className="py-3 text-right font-mono font-semibold text-[#171412] tabular-nums">
                            {formatNaira(ord.total_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ORDER MANAGEMENT */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#171412]">Order Queue</h1>
                  <p className="mt-1 text-xs text-[#6B6259]">
                    Accept, reject, or update live kitchen statuses. Changes sync immediately to customer
                    tracking.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E6DFD3] bg-white p-4">
                <div className="relative flex-1 min-w-[200px]">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B6259]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search reference, customer, phone..."
                    className="h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] pl-9 pr-3 text-xs text-[#171412] focus:border-[#C2410C] focus:outline-none"
                  />
                </div>

                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  aria-label="Filter by order status"
                  className="h-10 rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-xs font-medium text-[#171412]"
                >
                  <option value="All">All Statuses</option>
                  {ORDER_STATUS_LIST.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  value={orderDateFilter}
                  onChange={(e) => setOrderDateFilter(e.target.value)}
                  aria-label="Filter by date"
                  className="h-10 rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-xs text-[#171412]"
                />

                {(orderSearch || orderStatusFilter !== 'All' || orderDateFilter) && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderSearch('');
                      setOrderStatusFilter('All');
                      setOrderDateFilter('');
                    }}
                    className="text-xs font-semibold text-[#C2410C] hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E6DFD3] bg-white">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6DFD3] bg-[#FCFBF8] text-[#6B6259]">
                      <th className="px-4 py-3 font-semibold">Order Ref</th>
                      <th className="px-4 py-3 font-semibold">Customer &amp; Phone</th>
                      <th className="px-4 py-3 font-semibold">Fulfillment</th>
                      <th className="px-4 py-3 font-semibold">Total</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F4F0E8]">
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#6B6259]">
                          No orders match the current filter.
                        </td>
                      </tr>
                    ) : (
                      orders.map((ord) => (
                        <tr key={ord.id} className="hover:bg-[#FCFBF8]">
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-mono font-bold text-[#171412] tabular-nums">
                              {ord.order_ref}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#6B6259]">
                              {formatDateTimeWAT(ord.created_at)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-semibold text-[#171412]">{ord.customer_name}</p>
                            <p className="mt-0.5 font-mono text-[11px] text-[#4A433D]">
                              {ord.customer_phone}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top text-[#4A433D]">
                            <p className="capitalize font-medium text-[#171412]">
                              {ord.order_type} ·{' '}
                              {ord.payment_method === 'pay_on_delivery' ? 'COD' : 'Pay on Pickup'}
                            </p>
                            <p className="mt-0.5 max-w-[220px] truncate text-[11px]">
                              {ord.delivery_address}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top font-mono font-bold text-[#171412] tabular-nums">
                            {formatNaira(ord.total_amount)}
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <select
                              value={ord.status}
                              onChange={(e) =>
                                void handleUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                              }
                              aria-label={`Update status for ${ord.order_ref}`}
                              className={`h-8 rounded-md border border-[#E6DFD3] bg-white px-2 text-xs font-semibold ${getStatusColorClass(
                                ord.status
                              )}`}
                            >
                              {ORDER_STATUS_LIST.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3.5 text-right align-top">
                            <div className="inline-flex items-center gap-1.5">
                              {ord.status === 'Pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleUpdateOrderStatus(ord.id, 'Confirmed')}
                                    className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-700 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-800"
                                  >
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                    Accept
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleUpdateOrderStatus(ord.id, 'Cancelled')}
                                    className="inline-flex h-8 items-center rounded-md border border-red-200 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedOrder(ord)}
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E6DFD3] bg-white px-2.5 text-[11px] font-semibold text-[#171412] hover:bg-[#F4F0E8]"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                View
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: MENU MANAGEMENT */}
          {activeTab === 'menu' && (
            <div className="space-y-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#171412]">
                    Menu &amp; Dish Photography
                  </h1>
                  <p className="mt-1 text-xs text-[#6B6259]">
                    Add meals, edit Naira prices, upload dish photos, and toggle availability.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={openCreateMealModal}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C2410C] px-4 text-xs font-semibold text-white hover:bg-[#9A3412] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add New Meal
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {meals.map((meal) => (
                  <div
                    key={meal.id}
                    className="flex flex-col overflow-hidden rounded-xl border border-[#E6DFD3] bg-white"
                  >
                    <DishMedia meal={meal} className="aspect-4/3 w-full" />
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs text-[#6B6259]">
                          <span>{meal.category_name}</span>
                          <span className="font-mono font-bold text-[#171412] tabular-nums">
                            {formatNaira(meal.price)}
                          </span>
                        </div>
                        <h2 className="mt-1 font-display text-base font-bold text-[#171412]">
                          {meal.name}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-xs text-[#4A433D]">
                          {meal.description}
                        </p>
                      </div>

                      <div className="mt-4 space-y-3 border-t border-[#F4F0E8] pt-3">
                        <div className="flex items-center justify-between text-xs">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#171412]">
                            <input
                              type="checkbox"
                              checked={meal.is_available}
                              onChange={() => void handleToggleMealField(meal, 'is_available')}
                              className="h-3.5 w-3.5 accent-[#C2410C]"
                            />
                            Available
                          </label>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#171412]">
                            <input
                              type="checkbox"
                              checked={meal.is_featured}
                              onChange={() => void handleToggleMealField(meal, 'is_featured')}
                              className="h-3.5 w-3.5 accent-[#D97706]"
                            />
                            Featured
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditMealModal(meal)}
                            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] text-xs font-semibold text-[#171412] hover:bg-[#F4F0E8]"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteMeal(meal)}
                            aria-label={`Delete ${meal.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: NIGHT KITCHEN MODE & RESTAURANT SETTINGS */}
          {activeTab === 'settings' && settingsForm && (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#171412]">
                    Night Kitchen Mode &amp; Settings
                  </h1>
                  <p className="mt-1 text-xs text-[#6B6259]">
                    Configure Calabar operating hours, automatic open/closed switching, delivery fees,
                    and emergency order pausing.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C2410C] px-5 text-xs font-semibold text-white hover:bg-[#9A3412] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {savingSettings && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  Save All Settings
                </button>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                {/* Business & Delivery Settings */}
                <div className="space-y-4 rounded-xl border border-[#E6DFD3] bg-white p-6 lg:col-span-6">
                  <h2 className="font-display text-base font-bold text-[#171412]">
                    Business &amp; Delivery Rules
                  </h2>

                  <div>
                    <label htmlFor="set-name" className="block text-xs font-semibold text-[#4A433D]">
                      Restaurant Name
                    </label>
                    <input
                      id="set-name"
                      type="text"
                      value={settingsForm.restaurant_name}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, restaurant_name: e.target.value })
                      }
                      className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="set-phone" className="block text-xs font-semibold text-[#4A433D]">
                        Phone Number
                      </label>
                      <input
                        id="set-phone"
                        type="text"
                        value={settingsForm.phone}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, phone: e.target.value })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="set-wa" className="block text-xs font-semibold text-[#4A433D]">
                        WhatsApp (Intl Format)
                      </label>
                      <input
                        id="set-wa"
                        type="text"
                        value={settingsForm.whatsapp_number}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="set-addr" className="block text-xs font-semibold text-[#4A433D]">
                      Address
                    </label>
                    <textarea
                      id="set-addr"
                      rows={2}
                      value={settingsForm.address}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, address: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] p-3 text-sm"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="set-fee" className="block text-xs font-semibold text-[#4A433D]">
                        Delivery Fee (₦)
                      </label>
                      <input
                        id="set-fee"
                        type="number"
                        min={0}
                        value={settingsForm.delivery_fee}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            delivery_fee: Number(e.target.value) || 0,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="set-min" className="block text-xs font-semibold text-[#4A433D]">
                        Minimum Order (₦)
                      </label>
                      <input
                        id="set-min"
                        type="number"
                        min={0}
                        value={settingsForm.minimum_order}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            minimum_order: Number(e.target.value) || 0,
                          })
                        }
                        className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm"
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] p-3.5 text-sm font-medium text-[#171412]">
                    <span>Enable Calabar Delivery Service</span>
                    <input
                      type="checkbox"
                      checked={settingsForm.delivery_enabled}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, delivery_enabled: e.target.checked })
                      }
                      className="h-4 w-4 accent-[#C2410C]"
                    />
                  </label>
                </div>

                {/* Night Kitchen Controls & Hours */}
                <div className="space-y-4 rounded-xl border border-[#E6DFD3] bg-white p-6 lg:col-span-6">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#C2410C]" aria-hidden="true" />
                    <h2 className="font-display text-base font-bold text-[#171412]">
                      Night Kitchen Operating Controls
                    </h2>
                  </div>

                  <div>
                    <label htmlFor="set-mode" className="block text-xs font-semibold text-[#4A433D]">
                      Live Kitchen Availability Mode
                    </label>
                    <select
                      id="set-mode"
                      value={settingsForm.manual_status}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          manual_status: e.target.value as ManualKitchenStatus,
                        })
                      }
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm font-medium text-[#171412]"
                    >
                      <option value="auto">Automatic (Switch Open/Closed by WAT Schedule)</option>
                      <option value="open">Force Open Now (Accept Immediate Orders)</option>
                      <option value="paused">Pause Orders (Kitchen Temporarily Paused)</option>
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] p-3.5 text-sm font-medium text-[#171412]">
                    <span>Allow Scheduled Orders when Kitchen is Closed / Paused</span>
                    <input
                      type="checkbox"
                      checked={settingsForm.allow_scheduled_orders}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          allow_scheduled_orders: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-[#C2410C]"
                    />
                  </label>

                  <div className="border-t border-[#E6DFD3] pt-4">
                    <p className="text-xs font-semibold text-[#4A433D]">
                      Weekly Evening &amp; Night Hours (WAT)
                    </p>
                    <div className="mt-3 space-y-2">
                      {hoursForm.map((h) => (
                        <div
                          key={h.day_of_week}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F4F0E8] bg-[#FCFBF8] px-3 py-2 text-xs"
                        >
                          <label className="flex w-28 cursor-pointer items-center gap-2 font-semibold text-[#171412]">
                            <input
                              type="checkbox"
                              checked={h.is_open}
                              onChange={(e) =>
                                setHoursForm((prev) =>
                                  prev.map((row) =>
                                    row.day_of_week === h.day_of_week
                                      ? { ...row, is_open: e.target.checked }
                                      : row
                                  )
                                )
                              }
                              className="h-3.5 w-3.5 accent-[#C2410C]"
                            />
                            {h.day_name}
                          </label>

                          <div className="flex items-center gap-2">
                            <input
                              type="time"
                              disabled={!h.is_open}
                              value={h.open_time}
                              onChange={(e) =>
                                setHoursForm((prev) =>
                                  prev.map((row) =>
                                    row.day_of_week === h.day_of_week
                                      ? { ...row, open_time: e.target.value }
                                      : row
                                  )
                                )
                              }
                              aria-label={`${h.day_name} opening time`}
                              className="h-8 rounded border border-[#E6DFD3] bg-white px-2 font-mono text-xs disabled:opacity-40"
                            />
                            <span className="text-[#6B6259]">to</span>
                            <input
                              type="time"
                              disabled={!h.is_open}
                              value={h.close_time}
                              onChange={(e) =>
                                setHoursForm((prev) =>
                                  prev.map((row) =>
                                    row.day_of_week === h.day_of_week
                                      ? { ...row, close_time: e.target.value }
                                      : row
                                  )
                                )
                              }
                              aria-label={`${h.day_name} closing time`}
                              className="h-8 rounded border border-[#E6DFD3] bg-white px-2 font-mono text-xs disabled:opacity-40"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </form>
          )}
        </main>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171412]/65 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E6DFD3] pb-3">
              <div>
                <p className="font-mono text-lg font-bold text-[#171412]">
                  {selectedOrder.order_ref}
                </p>
                <p className="text-xs text-[#6B6259]">
                  {formatDateTimeWAT(selectedOrder.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="rounded-lg p-1.5 text-[#4A433D] hover:bg-[#F4F0E8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div>
                <p className="text-xs text-[#6B6259]">Customer</p>
                <p className="font-semibold text-[#171412]">
                  {selectedOrder.customer_name} · {selectedOrder.customer_phone}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B6259]">Delivery / Pickup Address</p>
                <p className="text-[#171412]">{selectedOrder.delivery_address}</p>
                {selectedOrder.delivery_notes && (
                  <p className="mt-1 text-xs italic text-[#6B6259]">
                    Note: {selectedOrder.delivery_notes}
                  </p>
                )}
              </div>
              {selectedOrder.scheduled_for && (
                <div>
                  <p className="text-xs text-[#6B6259]">Scheduled For</p>
                  <p className="font-medium text-[#C2410C]">{selectedOrder.scheduled_for}</p>
                </div>
              )}

              <ul className="divide-y divide-[#F4F0E8] border-t border-[#E6DFD3] pt-2">
                {selectedOrder.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-2 text-xs">
                    <span>
                      {item.meal_name} × {item.quantity}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatNaira(item.line_total)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex items-center justify-between border-t border-[#E6DFD3] pt-3 font-bold">
                <span>Total</span>
                <span className="font-mono text-[#C2410C] tabular-nums">
                  {formatNaira(selectedOrder.total_amount)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Meal Modal */}
      {showMealModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171412]/65 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowMealModal(false)}
        >
          <form
            onSubmit={handleSaveMeal}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E6DFD3] pb-3">
              <h2 className="font-display text-lg font-bold text-[#171412]">
                {editingMeal ? `Edit ${editingMeal.name}` : 'Add New Menu Meal'}
              </h2>
              <button
                type="button"
                onClick={() => setShowMealModal(false)}
                aria-label="Close meal form"
                className="rounded-lg p-1.5 text-[#4A433D] hover:bg-[#F4F0E8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="meal-name" className="block text-xs font-semibold text-[#4A433D]">
                  Meal Name *
                </label>
                <input
                  id="meal-name"
                  type="text"
                  required
                  value={mealForm.name}
                  onChange={(e) => setMealForm({ ...mealForm, name: e.target.value })}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="meal-cat" className="block text-xs font-semibold text-[#4A433D]">
                    Category *
                  </label>
                  <select
                    id="meal-cat"
                    value={mealForm.category_id}
                    onChange={(e) =>
                      setMealForm({ ...mealForm, category_id: Number(e.target.value) })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="meal-price" className="block text-xs font-semibold text-[#4A433D]">
                    Price (₦) *
                  </label>
                  <input
                    id="meal-price"
                    type="number"
                    required
                    min={100}
                    value={mealForm.price}
                    onChange={(e) => setMealForm({ ...mealForm, price: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="meal-prep" className="block text-xs font-semibold text-[#4A433D]">
                    Prep Time (mins)
                  </label>
                  <input
                    id="meal-prep"
                    type="number"
                    min={5}
                    value={mealForm.prep_time_mins}
                    onChange={(e) => setMealForm({ ...mealForm, prep_time_mins: e.target.value })}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="meal-spice" className="block text-xs font-semibold text-[#4A433D]">
                    Spice Level
                  </label>
                  <select
                    id="meal-spice"
                    value={mealForm.spice_level}
                    onChange={(e) =>
                      setMealForm({
                        ...mealForm,
                        spice_level: e.target.value as Meal['spice_level'],
                      })
                    }
                    className="mt-1 h-10 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3 text-sm"
                  >
                    <option value="Mild">Mild</option>
                    <option value="Medium">Medium</option>
                    <option value="Spicy">Spicy</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="meal-desc" className="block text-xs font-semibold text-[#4A433D]">
                  Description
                </label>
                <textarea
                  id="meal-desc"
                  rows={3}
                  value={mealForm.description}
                  onChange={(e) => setMealForm({ ...mealForm, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A433D]">
                  Food Photograph Upload (PNG, JPG, WebP)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#E6DFD3] bg-[#FCFBF8] px-3.5 text-xs font-semibold text-[#171412] hover:bg-[#F4F0E8]">
                    {uploadingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-3.5 w-3.5 text-[#C2410C]" aria-hidden="true" />
                    )}
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleMealImageUpload}
                      className="sr-only"
                    />
                  </label>
                  {mealForm.image_url && (
                    <span className="truncate font-mono text-[11px] text-emerald-700">
                      Photo attached
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-6 pt-1 text-xs font-medium text-[#171412]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={mealForm.is_available}
                    onChange={(e) => setMealForm({ ...mealForm, is_available: e.target.checked })}
                    className="h-4 w-4 accent-[#C2410C]"
                  />
                  Available on Menu
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={mealForm.is_featured}
                    onChange={(e) => setMealForm({ ...mealForm, is_featured: e.target.checked })}
                    className="h-4 w-4 accent-[#D97706]"
                  />
                  Feature on Homepage
                </label>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-[#E6DFD3] pt-4">
              <button
                type="button"
                onClick={() => setShowMealModal(false)}
                className="h-10 rounded-lg border border-[#E6DFD3] px-4 text-xs font-semibold text-[#4A433D] hover:bg-[#F4F0E8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMeal}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#C2410C] px-5 text-xs font-semibold text-white hover:bg-[#9A3412] disabled:opacity-60"
              >
                {savingMeal && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {editingMeal ? 'Save Changes' : 'Add Meal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
