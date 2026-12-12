import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { db, getUploadsDir, initDatabase } from './server/db.ts';
import {
  authenticateAdmin,
  claimInitialAdmin,
  getAdminAuthStatus,
  requireAdminAuth,
  signAdminToken,
  type AuthenticatedRequest,
} from './server/auth.ts';
import { evaluateNightKitchenStatus } from './server/nightKitchen.ts';
import type {
  OpeningHour,
  Order,
  OrderItem,
  OrderStatus,
  RestaurantSettings,
} from './src/types.ts';

initDatabase();

const app = express();
const PORT = 3000;

app.set('trust proxy', true);
app.use(express.json({ limit: '6mb' }));
app.use('/uploads', express.static(getUploadsDir()));

const VALID_STATUSES: ReadonlyArray<OrderStatus> = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D+/g, '');
}

function getSettingsAndHours(): { settings: RestaurantSettings; opening_hours: OpeningHour[] } {
  const row = db.prepare('SELECT * FROM restaurant_settings WHERE id = 1').get() as Record<string, unknown>;
  const settings: RestaurantSettings = {
    id: Number(row.id),
    restaurant_name: String(row.restaurant_name),
    phone: String(row.phone),
    whatsapp_number: String(row.whatsapp_number),
    address: String(row.address),
    delivery_enabled: Boolean(row.delivery_enabled),
    delivery_fee: Number(row.delivery_fee),
    minimum_order: Number(row.minimum_order),
    manual_status: String(row.manual_status) as RestaurantSettings['manual_status'],
    allow_scheduled_orders: Boolean(row.allow_scheduled_orders),
    updated_at: String(row.updated_at),
  };

  const hourRows = db.prepare('SELECT * FROM opening_hours ORDER BY day_of_week ASC').all() as Array<
    Record<string, unknown>
  >;
  const opening_hours: OpeningHour[] = hourRows.map((h) => ({
    id: Number(h.id),
    day_of_week: Number(h.day_of_week),
    day_name: String(h.day_name),
    is_open: Boolean(h.is_open),
    open_time: String(h.open_time),
    close_time: String(h.close_time),
  }));

  return { settings, opening_hours };
}

function hydrateOrders(orderRows: Array<Record<string, unknown>>): Order[] {
  if (orderRows.length === 0) return [];
  const itemStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
  return orderRows.map((o) => {
    const rawItems = itemStmt.all(Number(o.id)) as Array<Record<string, unknown>>;
    const items: OrderItem[] = rawItems.map((it) => ({
      id: Number(it.id),
      order_id: Number(it.order_id),
      meal_id: it.meal_id !== null && it.meal_id !== undefined ? Number(it.meal_id) : null,
      meal_name: String(it.meal_name),
      unit_price: Number(it.unit_price),
      quantity: Number(it.quantity),
      line_total: Number(it.line_total),
    }));

    return {
      id: Number(o.id),
      order_ref: String(o.order_ref),
      customer_name: String(o.customer_name),
      customer_phone: String(o.customer_phone),
      customer_email: String(o.customer_email || ''),
      delivery_address: String(o.delivery_address || ''),
      delivery_notes: String(o.delivery_notes || ''),
      order_type: String(o.order_type) as Order['order_type'],
      payment_method: String(o.payment_method) as Order['payment_method'],
      status: String(o.status) as OrderStatus,
      scheduled_for: o.scheduled_for ? String(o.scheduled_for) : null,
      subtotal: Number(o.subtotal),
      delivery_fee: Number(o.delivery_fee),
      total_amount: Number(o.total_amount),
      created_at: String(o.created_at),
      updated_at: String(o.updated_at),
      items,
    };
  });
}

function mapMealRow(m: Record<string, unknown>) {
  return {
    id: Number(m.id),
    category_id: Number(m.category_id),
    category_name: String(m.category_name),
    category_slug: String(m.category_slug),
    name: String(m.name),
    slug: String(m.slug),
    description: String(m.description),
    price: Number(m.price),
    image_url: String(m.image_url || ''),
    is_available: Boolean(m.is_available),
    is_featured: Boolean(m.is_featured),
    prep_time_mins: Number(m.prep_time_mins),
    spice_level: String(m.spice_level || 'Medium'),
    created_at: String(m.created_at),
    updated_at: String(m.updated_at),
  };
}

// ==========================================
// PUBLIC CUSTOMER API ENDPOINTS
// ==========================================

app.get('/api/storefront', (_req, res) => {
  const { settings, opening_hours } = getSettingsAndHours();
  const kitchen_status = evaluateNightKitchenStatus(settings, opening_hours);
  res.json({ settings, opening_hours, kitchen_status });
});

app.get('/api/categories', (_req, res) => {
  const categories = db
    .prepare('SELECT id, name, slug, description, sort_order FROM categories ORDER BY sort_order ASC, id ASC')
    .all();
  res.json({ categories });
});

app.get('/api/meals', (req, res) => {
  const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const featuredOnly = req.query.featured === '1';

  let sql = `
    SELECT m.*, c.name AS category_name, c.slug AS category_slug
    FROM meals m
    JOIN categories c ON m.category_id = c.id
    WHERE 1=1
  `;
  const params: unknown[] = [];

  if (categorySlug && categorySlug !== 'all') {
    sql += ' AND c.slug = ?';
    params.push(categorySlug);
  }
  if (featuredOnly) {
    sql += ' AND m.is_featured = 1';
  }
  if (search) {
    sql += ' AND (lower(m.name) LIKE ? OR lower(m.description) LIKE ? OR lower(c.name) LIKE ?)';
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  sql += ' ORDER BY m.is_featured DESC, c.sort_order ASC, m.id ASC';
  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  res.json({ meals: rows.map(mapMealRow) });
});

app.post('/api/orders', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const customerName = String(body.customer_name || '').trim();
    const customerPhone = String(body.customer_phone || '').trim();
    const customerEmail = String(body.customer_email || '').trim();
    const deliveryAddress = String(body.delivery_address || '').trim();
    const deliveryNotes = String(body.delivery_notes || '').trim();
    const orderType = body.order_type === 'pickup' ? 'pickup' : 'delivery';
    const paymentMethod = body.payment_method === 'pay_on_pickup' ? 'pay_on_pickup' : 'pay_on_delivery';
    const scheduledFor = body.scheduled_for ? String(body.scheduled_for).trim() : null;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (customerName.length < 2) {
      res.status(400).json({ error: 'Please provide your full name.' });
      return;
    }
    if (normalizePhone(customerPhone).length < 7) {
      res.status(400).json({ error: 'Please provide a valid Nigerian phone number.' });
      return;
    }
    if (orderType === 'delivery' && deliveryAddress.length < 5) {
      res.status(400).json({ error: 'Please provide your delivery address in Calabar.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    const { settings, opening_hours } = getSettingsAndHours();
    const kitchenStatus = evaluateNightKitchenStatus(settings, opening_hours);

    if (orderType === 'delivery' && !settings.delivery_enabled) {
      res.status(400).json({ error: 'Delivery is currently disabled. Please select Pickup instead.' });
      return;
    }

    if (!kitchenStatus.can_order_now) {
      if (!kitchenStatus.can_schedule || !scheduledFor) {
        res.status(400).json({
          error: kitchenStatus.can_schedule
            ? `${kitchenStatus.reason} Please select a scheduled order time window to proceed.`
            : `${kitchenStatus.reason} Ordering is currently unavailable.`,
        });
        return;
      }
    }

    const mealLookup = db.prepare('SELECT id, name, price, is_available FROM meals WHERE id = ?');
    const resolvedItems: Array<{ meal_id: number; meal_name: string; unit_price: number; quantity: number; line_total: number }> = [];
    let subtotal = 0;

    for (const raw of rawItems) {
      const entry = raw as Record<string, unknown>;
      const mealId = Number(entry.meal_id);
      const qty = Math.floor(Number(entry.quantity));
      if (!Number.isInteger(mealId) || mealId <= 0 || !Number.isInteger(qty) || qty <= 0 || qty > 50) {
        res.status(400).json({ error: 'Invalid meal quantity in cart.' });
        return;
      }
      const mealRow = mealLookup.get(mealId) as
        | { id: number; name: string; price: number; is_available: number }
        | undefined;
      if (!mealRow) {
        res.status(400).json({ error: 'One of the selected meals is no longer on the menu.' });
        return;
      }
      if (!mealRow.is_available) {
        res.status(400).json({ error: `${mealRow.name} is currently unavailable.` });
        return;
      }
      const unitPrice = Number(mealRow.price);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      resolvedItems.push({
        meal_id: mealRow.id,
        meal_name: mealRow.name,
        unit_price: unitPrice,
        quantity: qty,
        line_total: lineTotal,
      });
    }

    if (subtotal < settings.minimum_order) {
      res.status(400).json({
        error: `Minimum order amount is ₦${settings.minimum_order.toLocaleString('en-NG')}.`,
      });
      return;
    }

    const deliveryFee = orderType === 'delivery' ? settings.delivery_fee : 0;
    const totalAmount = subtotal + deliveryFee;

    // Generate unique sequential-style reference OK-YYYY-XXXX
    const year = new Date().getFullYear();
    const seqRow = db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM orders').get() as { next_id: number };
    const suffix = String(seqRow.next_id + 100).padStart(4, '0');
    const randomTag = crypto.randomBytes(1).toString('hex').toUpperCase();
    const orderRef = `OK-${year}-${suffix}${randomTag}`;

    const cleanAddress = orderType === 'pickup' ? `Pickup at ${settings.address}` : deliveryAddress;

    db.prepare(`
      INSERT INTO customers (full_name, phone, email, default_address)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(phone) DO UPDATE SET
        full_name = excluded.full_name,
        email = CASE WHEN excluded.email != '' THEN excluded.email ELSE customers.email END,
        default_address = CASE WHEN excluded.default_address != '' THEN excluded.default_address ELSE customers.default_address END
    `).run(customerName, customerPhone, customerEmail, cleanAddress);

    const custRow = db.prepare('SELECT id FROM customers WHERE phone = ?').get(customerPhone) as { id: number };

    const orderResult = db.prepare(`
      INSERT INTO orders (
        order_ref, customer_id, customer_name, customer_phone, customer_email,
        delivery_address, delivery_notes, order_type, payment_method, status,
        scheduled_for, subtotal, delivery_fee, total_amount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?, ?, ?)
    `).run(
      orderRef,
      custRow.id,
      customerName,
      customerPhone,
      customerEmail,
      cleanAddress,
      deliveryNotes,
      orderType,
      orderType === 'pickup' ? 'pay_on_pickup' : paymentMethod,
      scheduledFor,
      subtotal,
      deliveryFee,
      totalAmount
    );

    const orderId = Number(orderResult.lastInsertRowid);
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, meal_id, meal_name, unit_price, quantity, line_total)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const item of resolvedItems) {
      insertItem.run(orderId, item.meal_id, item.meal_name, item.unit_price, item.quantity, item.line_total);
    }

    const createdRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
    const [order] = hydrateOrders([createdRow]);
    res.status(201).json({ order });
  } catch (err) {
    console.error('Order creation failed:', err);
    res.status(500).json({ error: 'Unable to submit order right now. Please try again.' });
  }
});

app.get('/api/track-order', (req, res) => {
  const orderRef = typeof req.query.ref === 'string' ? req.query.ref.trim().toUpperCase() : '';
  const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';

  if (!orderRef || !phone) {
    res.status(400).json({ error: 'Both Order Reference and Phone Number are required.' });
    return;
  }

  const row = db.prepare('SELECT * FROM orders WHERE upper(order_ref) = ?').get(orderRef) as
    | Record<string, unknown>
    | undefined;

  if (!row) {
    res.status(404).json({ error: 'No order found matching that reference and phone number.' });
    return;
  }

  const storedDigits = normalizePhone(String(row.customer_phone));
  const inputDigits = normalizePhone(phone);
  // Match full digits or last 10 digits (handles 0803... vs +234803...)
  const matched =
    storedDigits === inputDigits ||
    (storedDigits.length >= 10 &&
      inputDigits.length >= 10 &&
      storedDigits.slice(-10) === inputDigits.slice(-10));

  if (!matched) {
    res.status(404).json({ error: 'No order found matching that reference and phone number.' });
    return;
  }

  const [order] = hydrateOrders([row]);
  res.json({ order });
});

// ==========================================
// ADMIN AUTHENTICATION ENDPOINTS
// ==========================================

app.get('/api/admin/auth/status', (_req, res) => {
  res.json(getAdminAuthStatus());
});

app.post('/api/admin/auth/claim', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const name = String(body.name || "Oga's Kitchen Admin").trim();
    const email = String(body.email || '').trim();
    const password = String(body.password || '');

    if (!email.includes('@') || email.length < 5) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
      return;
    }

    const admin = claimInitialAdmin(name, email, password);
    const token = signAdminToken({
      sub: admin.sub,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    });
    res.status(201).json({
      token,
      admin: { name: admin.name, email: admin.email, role: admin.role },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to initialize admin account.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/admin/auth/login', (req, res) => {
  const body = req.body as Record<string, unknown>;
  const email = String(body.email || '').trim();
  const password = String(body.password || '');

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const admin = authenticateAdmin(email, password);
  if (!admin) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signAdminToken({
    sub: admin.sub,
    email: admin.email,
    name: admin.name,
    role: admin.role,
  });

  res.json({
    token,
    admin: { name: admin.name, email: admin.email, role: admin.role },
  });
});

app.get('/api/admin/auth/me', requireAdminAuth, (req: AuthenticatedRequest, res) => {
  res.json({ admin: req.admin });
});

// ==========================================
// PROTECTED ADMIN ENDPOINTS
// ==========================================

app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
  const statsRow = db.prepare(`
    SELECT
      COUNT(*) AS total_orders,
      SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) AS pending_orders,
      SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) AS completed_orders,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS total_sales,
      SUM(CASE WHEN date(created_at) = date('now') THEN 1 ELSE 0 END) AS today_orders,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' AND created_at >= datetime('now', '-7 days') THEN total_amount ELSE 0 END), 0) AS weekly_sales,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' AND created_at >= datetime('now', '-30 days') THEN total_amount ELSE 0 END), 0) AS monthly_sales
    FROM orders
  `).get() as Record<string, unknown>;

  const mealStats = db
    .prepare('SELECT COUNT(*) AS available_meals FROM meals WHERE is_available = 1')
    .get() as { available_meals: number };

  const dailyRows = db.prepare(`
    SELECT
      date(created_at) AS d,
      COUNT(*) AS orders,
      COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
    FROM orders
    WHERE created_at >= datetime('now', '-6 days')
    GROUP BY date(created_at)
    ORDER BY d ASC
  `).all() as Array<{ d: string; orders: number; revenue: number }>;

  const dailyMap = new Map(dailyRows.map((r) => [r.d, r]));
  const daily_revenue: Array<{ date: string; label: string; revenue: number; orders: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const found = dailyMap.get(iso);
    daily_revenue.push({
      date: iso,
      label: dt.toLocaleDateString('en-NG', { weekday: 'short' }),
      revenue: found ? Number(found.revenue) : 0,
      orders: found ? Number(found.orders) : 0,
    });
  }

  const topMealsRows = db.prepare(`
    SELECT
      oi.meal_name,
      SUM(oi.quantity) AS quantity,
      SUM(oi.line_total) AS revenue
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE o.status != 'Cancelled'
    GROUP BY oi.meal_name
    ORDER BY quantity DESC
    LIMIT 5
  `).all() as Array<{ meal_name: string; quantity: number; revenue: number }>;

  const recentRows = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 6').all() as Array<
    Record<string, unknown>
  >;

  res.json({
    total_orders: Number(statsRow.total_orders || 0),
    pending_orders: Number(statsRow.pending_orders || 0),
    completed_orders: Number(statsRow.completed_orders || 0),
    total_sales: Number(statsRow.total_sales || 0),
    available_meals: Number(mealStats.available_meals || 0),
    today_orders: Number(statsRow.today_orders || 0),
    weekly_sales: Number(statsRow.weekly_sales || 0),
    monthly_sales: Number(statsRow.monthly_sales || 0),
    daily_revenue,
    top_meals: topMealsRows.map((t) => ({
      meal_name: String(t.meal_name),
      quantity: Number(t.quantity),
      revenue: Number(t.revenue),
    })),
    recent_orders: hydrateOrders(recentRows),
  });
});

app.get('/api/admin/orders', requireAdminAuth, (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const dateFilter = typeof req.query.date === 'string' ? req.query.date.trim() : '';

  let sql = 'SELECT * FROM orders WHERE 1=1';
  const params: unknown[] = [];

  if (status && status !== 'All') {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (dateFilter) {
    sql += ' AND date(created_at) = ?';
    params.push(dateFilter);
  }
  if (search) {
    sql += ' AND (lower(order_ref) LIKE ? OR lower(customer_name) LIKE ? OR lower(customer_phone) LIKE ?)';
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  sql += ' ORDER BY id DESC';
  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  res.json({ orders: hydrateOrders(rows) });
});

app.patch('/api/admin/orders/:id/status', requireAdminAuth, (req, res) => {
  const orderId = Number(req.params.id);
  const status = String((req.body as Record<string, unknown>).status || '') as OrderStatus;

  if (!Number.isInteger(orderId) || orderId <= 0) {
    res.status(400).json({ error: 'Invalid order ID.' });
    return;
  }
  if (!VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  const result = db
    .prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?")
    .run(status, orderId);

  if (result.changes === 0) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
  const [order] = hydrateOrders([updated]);
  res.json({ order });
});

app.post('/api/admin/upload', requireAdminAuth, (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const dataUrl = String(body.data_url || '');
    const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Unsupported image format. Upload PNG, JPG, or WebP.' });
      return;
    }

    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be 3 MB or smaller.' });
      return;
    }

    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const filename = `meal-${crypto.randomUUID()}.${ext}`;
    const uploadsDir = getUploadsDir();
    const targetPath = path.resolve(uploadsDir, filename);

    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ image_url: `/uploads/${filename}` });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Unable to save uploaded image.' });
  }
});

app.post('/api/admin/meals', requireAdminAuth, (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const name = String(body.name || '').trim();
    const categoryId = Number(body.category_id);
    const description = String(body.description || '').trim();
    const price = Number(body.price);
    const imageUrl = String(body.image_url || '').trim();
    const isAvailable = body.is_available === false ? 0 : 1;
    const isFeatured = body.is_featured === true ? 1 : 0;
    const prepTime = Math.max(5, Math.min(180, Number(body.prep_time_mins) || 20));
    const spiceLevel = ['Mild', 'Medium', 'Spicy'].includes(String(body.spice_level))
      ? String(body.spice_level)
      : 'Medium';

    if (name.length < 2) {
      res.status(400).json({ error: 'Meal name is required.' });
      return;
    }
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      res.status(400).json({ error: 'Please select a valid category.' });
      return;
    }
    if (Number.isNaN(price) || price < 100) {
      res.status(400).json({ error: 'Price must be at least ₦100.' });
      return;
    }

    const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
    if (!catExists) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }

    const baseSlug = slugify(name);
    const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

    const result = db.prepare(`
      INSERT INTO meals (
        category_id, name, slug, description, price, image_url,
        is_available, is_featured, prep_time_mins, spice_level
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(categoryId, name, slug, description, price, imageUrl, isAvailable, isFeatured, prepTime, spiceLevel);

    const row = db.prepare(`
      SELECT m.*, c.name AS category_name, c.slug AS category_slug
      FROM meals m JOIN categories c ON m.category_id = c.id
      WHERE m.id = ?
    `).get(Number(result.lastInsertRowid)) as Record<string, unknown>;

    res.status(201).json({ meal: mapMealRow(row) });
  } catch (err) {
    console.error('Create meal error:', err);
    res.status(500).json({ error: 'Unable to create meal.' });
  }
});

app.put('/api/admin/meals/:id', requireAdminAuth, (req, res) => {
  const mealId = Number(req.params.id);
  if (!Number.isInteger(mealId) || mealId <= 0) {
    res.status(400).json({ error: 'Invalid meal ID.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM meals WHERE id = ?').get(mealId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Meal not found.' });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const name = body.name !== undefined ? String(body.name).trim() : String(existing.name);
  const categoryId = body.category_id !== undefined ? Number(body.category_id) : Number(existing.category_id);
  const description = body.description !== undefined ? String(body.description).trim() : String(existing.description);
  const price = body.price !== undefined ? Number(body.price) : Number(existing.price);
  const imageUrl = body.image_url !== undefined ? String(body.image_url).trim() : String(existing.image_url);
  const isAvailable =
    body.is_available !== undefined ? (body.is_available ? 1 : 0) : Number(existing.is_available);
  const isFeatured =
    body.is_featured !== undefined ? (body.is_featured ? 1 : 0) : Number(existing.is_featured);
  const prepTime =
    body.prep_time_mins !== undefined ? Math.max(5, Math.min(180, Number(body.prep_time_mins) || 20)) : Number(existing.prep_time_mins);
  const spiceLevel =
    body.spice_level !== undefined && ['Mild', 'Medium', 'Spicy'].includes(String(body.spice_level))
      ? String(body.spice_level)
      : String(existing.spice_level);

  if (name.length < 2 || Number.isNaN(price) || price < 100) {
    res.status(400).json({ error: 'Meal name and valid price (₦100+) are required.' });
    return;
  }

  db.prepare(`
    UPDATE meals SET
      category_id = ?, name = ?, description = ?, price = ?, image_url = ?,
      is_available = ?, is_featured = ?, prep_time_mins = ?, spice_level = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(categoryId, name, description, price, imageUrl, isAvailable, isFeatured, prepTime, spiceLevel, mealId);

  const row = db.prepare(`
    SELECT m.*, c.name AS category_name, c.slug AS category_slug
    FROM meals m JOIN categories c ON m.category_id = c.id
    WHERE m.id = ?
  `).get(mealId) as Record<string, unknown>;

  res.json({ meal: mapMealRow(row) });
});

app.delete('/api/admin/meals/:id', requireAdminAuth, (req, res) => {
  const mealId = Number(req.params.id);
  if (!Number.isInteger(mealId) || mealId <= 0) {
    res.status(400).json({ error: 'Invalid meal ID.' });
    return;
  }
  const result = db.prepare('DELETE FROM meals WHERE id = ?').run(mealId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Meal not found.' });
    return;
  }
  res.json({ deleted: true });
});

app.put('/api/admin/settings', requireAdminAuth, (req, res) => {
  const body = req.body as Record<string, unknown>;
  const rawSettings = (body.settings || {}) as Record<string, unknown>;
  const rawHours = Array.isArray(body.opening_hours) ? body.opening_hours : null;

  const current = getSettingsAndHours().settings;
  const restaurantName = String(rawSettings.restaurant_name ?? current.restaurant_name).trim();
  const phone = String(rawSettings.phone ?? current.phone).trim();
  const whatsappNumber = normalizePhone(String(rawSettings.whatsapp_number ?? current.whatsapp_number)) || '2348131909809';
  const address = String(rawSettings.address ?? current.address).trim();
  const deliveryEnabled = rawSettings.delivery_enabled !== undefined ? (rawSettings.delivery_enabled ? 1 : 0) : (current.delivery_enabled ? 1 : 0);
  const deliveryFee = Math.max(0, Number(rawSettings.delivery_fee ?? current.delivery_fee) || 0);
  const minimumOrder = Math.max(0, Number(rawSettings.minimum_order ?? current.minimum_order) || 0);
  const manualStatus = ['auto', 'open', 'paused'].includes(String(rawSettings.manual_status))
    ? String(rawSettings.manual_status)
    : current.manual_status;
  const allowScheduled = rawSettings.allow_scheduled_orders !== undefined
    ? (rawSettings.allow_scheduled_orders ? 1 : 0)
    : (current.allow_scheduled_orders ? 1 : 0);

  db.prepare(`
    UPDATE restaurant_settings SET
      restaurant_name = ?, phone = ?, whatsapp_number = ?, address = ?,
      delivery_enabled = ?, delivery_fee = ?, minimum_order = ?,
      manual_status = ?, allow_scheduled_orders = ?, updated_at = datetime('now')
    WHERE id = 1
  `).run(
    restaurantName,
    phone,
    whatsappNumber,
    address,
    deliveryEnabled,
    deliveryFee,
    minimumOrder,
    manualStatus,
    allowScheduled
  );

  if (rawHours) {
    const updateHour = db.prepare(
      'UPDATE opening_hours SET is_open = ?, open_time = ?, close_time = ? WHERE day_of_week = ?'
    );
    for (const item of rawHours) {
      const h = item as Record<string, unknown>;
      const day = Number(h.day_of_week);
      if (!Number.isInteger(day) || day < 0 || day > 6) continue;
      const isOpen = h.is_open ? 1 : 0;
      const openTime = /^\d{2}:\d{2}$/.test(String(h.open_time)) ? String(h.open_time) : '16:00';
      const closeTime = /^\d{2}:\d{2}$/.test(String(h.close_time)) ? String(h.close_time) : '01:00';
      updateHour.run(isOpen, openTime, closeTime, day);
    }
  }

  const updated = getSettingsAndHours();
  const kitchen_status = evaluateNightKitchenStatus(updated.settings, updated.opening_hours);
  res.json({ ...updated, kitchen_status });
});

// ==========================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC
// ==========================================

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Oga's Kitchen server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
