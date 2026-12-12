import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'ogas_kitchen.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function getUploadsDir(): string {
  return UPLOADS_DIR;
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS meals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL,
      price NUMERIC NOT NULL CHECK (price >= 0),
      image_url TEXT NOT NULL DEFAULT '',
      is_available INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      prep_time_mins INTEGER NOT NULL DEFAULT 25,
      spice_level TEXT NOT NULL DEFAULT 'Medium',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_meals_category ON meals(category_id);
    CREATE INDEX IF NOT EXISTS idx_meals_featured ON meals(is_featured, is_available);

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL DEFAULT '',
      default_address TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_ref TEXT NOT NULL UNIQUE,
      customer_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      delivery_address TEXT NOT NULL DEFAULT '',
      delivery_notes TEXT NOT NULL DEFAULT '',
      order_type TEXT NOT NULL CHECK (order_type IN ('delivery', 'pickup')),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('pay_on_delivery', 'pay_on_pickup')),
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (
        status IN (
          'Pending',
          'Confirmed',
          'Preparing',
          'Ready for Pickup',
          'Out for Delivery',
          'Delivered',
          'Cancelled'
        )
      ),
      scheduled_for TEXT,
      subtotal NUMERIC NOT NULL CHECK (subtotal >= 0),
      delivery_fee NUMERIC NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
      total_amount NUMERIC NOT NULL CHECK (total_amount >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_ref_phone ON orders(order_ref, customer_phone);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      meal_id INTEGER,
      meal_name TEXT NOT NULL,
      unit_price NUMERIC NOT NULL CHECK (unit_price >= 0),
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      line_total NUMERIC NOT NULL CHECK (line_total >= 0),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (meal_id) REFERENCES meals(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);

    CREATE TABLE IF NOT EXISTS restaurant_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      restaurant_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp_number TEXT NOT NULL,
      address TEXT NOT NULL,
      delivery_enabled INTEGER NOT NULL DEFAULT 1,
      delivery_fee NUMERIC NOT NULL DEFAULT 1200,
      minimum_order NUMERIC NOT NULL DEFAULT 2500,
      manual_status TEXT NOT NULL DEFAULT 'auto' CHECK (manual_status IN ('auto', 'open', 'paused')),
      allow_scheduled_orders INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS opening_hours (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day_of_week INTEGER NOT NULL UNIQUE CHECK (day_of_week >= 0 AND day_of_week <= 6),
      day_name TEXT NOT NULL,
      is_open INTEGER NOT NULL DEFAULT 1,
      open_time TEXT NOT NULL,
      close_time TEXT NOT NULL
    );
  `);

  seedInitialData();
}

function seedInitialData(): void {
  const settingsCount = db.prepare('SELECT COUNT(*) AS count FROM restaurant_settings').get() as { count: number };
  if (settingsCount.count === 0) {
    db.prepare(`
      INSERT INTO restaurant_settings (
        id, restaurant_name, phone, whatsapp_number, address,
        delivery_enabled, delivery_fee, minimum_order, manual_status, allow_scheduled_orders
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      1,
      "Oga's Kitchen",
      '08131909809',
      '2348131909809',
      '226 MCC Road, beside Dafeu Pharmacy, Calabar, Cross River State, Nigeria.',
      1,
      1200,
      2500,
      'auto',
      1
    );
  }

  const hoursCount = db.prepare('SELECT COUNT(*) AS count FROM opening_hours').get() as { count: number };
  if (hoursCount.count === 0) {
    const defaultHours = [
      { day: 0, name: 'Sunday', is_open: 1, open_time: '15:00', close_time: '01:00' },
      { day: 1, name: 'Monday', is_open: 1, open_time: '16:00', close_time: '01:00' },
      { day: 2, name: 'Tuesday', is_open: 1, open_time: '16:00', close_time: '01:00' },
      { day: 3, name: 'Wednesday', is_open: 1, open_time: '16:00', close_time: '01:00' },
      { day: 4, name: 'Thursday', is_open: 1, open_time: '16:00', close_time: '01:00' },
      { day: 5, name: 'Friday', is_open: 1, open_time: '15:00', close_time: '02:00' },
      { day: 6, name: 'Saturday', is_open: 1, open_time: '15:00', close_time: '02:00' },
    ];
    const insertHour = db.prepare(
      'INSERT INTO opening_hours (day_of_week, day_name, is_open, open_time, close_time) VALUES (?, ?, ?, ?, ?)'
    );
    for (const h of defaultHours) {
      insertHour.run(h.day, h.name, h.is_open, h.open_time, h.close_time);
    }
  }

  const catCount = db.prepare('SELECT COUNT(*) AS count FROM categories').get() as { count: number };
  if (catCount.count === 0) {
    const categories = [
      { name: 'Rice & Specials', slug: 'rice-specials', description: 'Smoky party jollof, festive fried rice, and signature rice bowls.', sort_order: 1 },
      { name: 'Swallow & Soups', slug: 'swallow-soups', description: 'Authentic Cross River soups paired with smooth hand-pounded swallows.', sort_order: 2 },
      { name: 'Proteins', slug: 'proteins', description: 'Char-grilled chicken, crispy croaker, peppered beef, and sweet dodo.', sort_order: 3 },
      { name: 'Snacks', slug: 'snacks', description: 'Warm baked pastries and golden evening street bites.', sort_order: 4 },
      { name: 'Drinks', slug: 'drinks', description: 'Chilled spiced hibiscus zobo and creamy northern tiger nut blends.', sort_order: 5 },
      { name: 'Combos', slug: 'combos', description: 'Generous night feast platters designed for sharing or serious cravings.', sort_order: 6 },
    ];
    const insertCat = db.prepare(
      'INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)'
    );
    for (const c of categories) {
      insertCat.run(c.name, c.slug, c.description, c.sort_order);
    }
  }

  const mealCount = db.prepare('SELECT COUNT(*) AS count FROM meals').get() as { count: number };
  if (mealCount.count === 0) {
    const catRows = db.prepare('SELECT id, slug FROM categories').all() as Array<{ id: number; slug: string }>;
    const catMap = new Map(catRows.map((r) => [r.slug, r.id]));

    const meals = [
      {
        cat: 'rice-specials',
        name: 'Smoky Party Jollof Rice',
        slug: 'smoky-party-jollof-rice',
        description: 'Firewood-style tomato and scotch bonnet reduction steamed with long-grain parboiled rice, served with sweet fried plantains and pepper sauce.',
        price: 3500,
        image_url: '/src/assets/images/dish_jollof_chicken_1797106557486.jpg',
        is_available: 1,
        is_featured: 1,
        prep_time_mins: 20,
        spice_level: 'Medium',
      },
      {
        cat: 'rice-specials',
        name: 'Festive Fried Rice & Croaker',
        slug: 'festive-fried-rice-croaker',
        description: 'Savory herb-seasoned fried rice tossed with sweet corn, diced liver, carrots, and green peas, plated with crispy whole golden croaker.',
        price: 5800,
        image_url: '/src/assets/images/dish_fried_rice_fish_1797106558356.jpg',
        is_available: 1,
        is_featured: 1,
        prep_time_mins: 28,
        spice_level: 'Mild',
      },
      {
        cat: 'rice-specials',
        name: "White Rice & Oga's Pepper Stew",
        slug: 'white-rice-pepper-stew',
        description: 'Fluffy steamed jasmine-style white rice served with rich palm-oil & tomato buka stew, boiled egg, and sweet dodo.',
        price: 3200,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 18,
        spice_level: 'Spicy',
      },
      {
        cat: 'rice-specials',
        name: 'Calabar Native Rice (Iwuk Edesi)',
        slug: 'calabar-native-rice',
        description: 'Aromatic palm-oil coconut rice simmered with smoked dry fish, periwinkle, crayfish, and fragrant scent leaves.',
        price: 4200,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 25,
        spice_level: 'Medium',
      },
      {
        cat: 'swallow-soups',
        name: 'Calabar Afang Soup & Pounded Yam',
        slug: 'calabar-afang-soup-pounded-yam',
        description: 'Cross River signature soup of finely pounded ukazi leaves and fresh waterleaf simmered with palm oil, stockfish, and tender beef, paired with smooth pounded yam.',
        price: 5500,
        image_url: '/src/assets/images/dish_afang_soup_1797106558353.jpg',
        is_available: 1,
        is_featured: 1,
        prep_time_mins: 30,
        spice_level: 'Medium',
      },
      {
        cat: 'swallow-soups',
        name: 'Egusi Melon Soup & Golden Eba',
        slug: 'egusi-melon-soup-eba',
        description: 'Toasted ground melon seeds simmered with fresh bitterleaf, smoked catfish, and braised beef alongside warm yellow garri Eba.',
        price: 4800,
        image_url: '/src/assets/images/dish_egusi_swallow_1797106557920.jpg',
        is_available: 1,
        is_featured: 1,
        prep_time_mins: 25,
        spice_level: 'Medium',
      },
      {
        cat: 'swallow-soups',
        name: 'Edikang Ikong Soup & Fufu',
        slug: 'edikang-ikong-soup-fufu',
        description: 'Velvety Efik vegetable delicacy packed with fluted pumpkin (ugu) and waterleaf, assorted meats, cow skin, and periwinkle with silky cassava fufu.',
        price: 5400,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 30,
        spice_level: 'Mild',
      },
      {
        cat: 'swallow-soups',
        name: 'Vegetable Soup & Eba',
        slug: 'vegetable-soup-eba',
        description: 'Freshly chopped green ugu and waterleaf sautéed in rich meat stock with smoked mackerel and paired with smooth Eba.',
        price: 4400,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 22,
        spice_level: 'Mild',
      },
      {
        cat: 'swallow-soups',
        name: 'Extra Wrap (Pounded Yam / Fufu / Eba)',
        slug: 'extra-swallow-wrap',
        description: 'Additional warm, hand-turned swallow portion wrapped fresh to complete any soup order.',
        price: 1200,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 10,
        spice_level: 'Mild',
      },
      {
        cat: 'proteins',
        name: 'Suya-Spiced Grilled Chicken',
        slug: 'suya-spiced-grilled-chicken',
        description: 'Flame-charred chicken quarter basted in roasted peanut suya spice, ginger, and smoky pepper oil.',
        price: 2800,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 20,
        spice_level: 'Spicy',
      },
      {
        cat: 'proteins',
        name: 'Crispy Fried Croaker Fish',
        slug: 'crispy-fried-croaker-fish',
        description: 'Whole seasoned croaker fillet fried crisp and finished with sliced red onions and Calabar pepper relish.',
        price: 3400,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 22,
        spice_level: 'Medium',
      },
      {
        cat: 'proteins',
        name: 'Peppered Braised Beef',
        slug: 'peppered-braised-beef',
        description: 'Slow-braised beef cubes tossed in caramelized onion, bell pepper, and habanero glaze.',
        price: 2500,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 15,
        spice_level: 'Spicy',
      },
      {
        cat: 'proteins',
        name: 'Sweet Fried Plantain (Dodo)',
        slug: 'sweet-fried-plantain-dodo',
        description: 'Ripe golden plantain slices fried to crisp caramelized edges with a pinch of sea salt.',
        price: 1200,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 12,
        spice_level: 'Mild',
      },
      {
        cat: 'snacks',
        name: 'Flaky Nigerian Meat Pie (2 pcs)',
        slug: 'flaky-nigerian-meat-pie',
        description: 'Buttery golden shortcrust pastry filled with spiced minced beef, diced potato, and carrots.',
        price: 2200,
        image_url: '/src/assets/images/dish_meatpie_zobo_1797106559873.jpg',
        is_available: 1,
        is_featured: 1,
        prep_time_mins: 15,
        spice_level: 'Mild',
      },
      {
        cat: 'snacks',
        name: 'Warm Spiced Puff-Puff (8 pcs)',
        slug: 'warm-spiced-puff-puff',
        description: 'Pillowy golden-brown Nigerian dough puffs lightly scented with nutmeg and vanilla.',
        price: 1500,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 12,
        spice_level: 'Mild',
      },
      {
        cat: 'drinks',
        name: 'Chilled Spiced Pineapple Zobo (500ml)',
        slug: 'chilled-spiced-pineapple-zobo',
        description: 'Brewed hibiscus petals infused with fresh pineapple, crushed ginger, and cloves, served ice cold.',
        price: 1200,
        image_url: '/src/assets/images/dish_meatpie_zobo_1797106559873.jpg',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 5,
        spice_level: 'Mild',
      },
      {
        cat: 'drinks',
        name: 'Creamy Tiger Nut Blend (Kunu Aya)',
        slug: 'creamy-tiger-nut-blend',
        description: 'Cold-pressed roasted tiger nuts blended with fresh coconut milk, sweet dates, and mild ginger.',
        price: 1600,
        image_url: '',
        is_available: 1,
        is_featured: 0,
        prep_time_mins: 5,
        spice_level: 'Mild',
      },
      {
        cat: 'combos',
        name: "Oga's Night Feast Platter",
        slug: 'ogas-night-feast-platter',
        description: 'Generous platter combining Smoky Party Jollof, Grilled Chicken Quarter, Sweet Plantains, Peppered Beef, and a 500ml Chilled Zobo.',
        price: 8500,
        image_url: '/src/assets/images/hero_jollof_feast_1797106556608.jpg',
        is_available: 1,
        is_featured: 1,
        prep_time_mins: 25,
        spice_level: 'Medium',
      },
    ];

    const insertMeal = db.prepare(`
      INSERT INTO meals (
        category_id, name, slug, description, price, image_url,
        is_available, is_featured, prep_time_mins, spice_level
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const m of meals) {
      insertMeal.run(
        catMap.get(m.cat) ?? 1,
        m.name,
        m.slug,
        m.description,
        m.price,
        m.image_url,
        m.is_available,
        m.is_featured,
        m.prep_time_mins,
        m.spice_level
      );
    }
  }

  const orderCount = db.prepare('SELECT COUNT(*) AS count FROM orders').get() as { count: number };
  if (orderCount.count === 0) {
    seedDemoOrders();
  }
}

function seedDemoOrders(): void {
  const meals = db.prepare('SELECT id, name, price FROM meals').all() as Array<{ id: number; name: string; price: number }>;
  const mealByName = new Map(meals.map((m) => [m.name, m]));

  const demoOrders = [
    {
      ref: 'OK-2026-0101',
      name: 'Ekaette Bassey (Demo)',
      phone: '08034561122',
      email: 'ekaette.demo@example.com',
      address: '14 Marian Road, Calabar',
      notes: 'Call at gate please',
      order_type: 'delivery',
      payment_method: 'pay_on_delivery',
      status: 'Delivered',
      daysAgo: 5,
      items: [
        { name: 'Calabar Afang Soup & Pounded Yam', qty: 1 },
        { name: 'Chilled Spiced Pineapple Zobo (500ml)', qty: 2 },
      ],
    },
    {
      ref: 'OK-2026-0102',
      name: 'Chidi Okafor (Demo)',
      phone: '08123458899',
      email: '',
      address: '42 Ndidem Usang Iso Road, Calabar',
      notes: 'Extra pepper sauce on the side',
      order_type: 'delivery',
      payment_method: 'pay_on_delivery',
      status: 'Delivered',
      daysAgo: 3,
      items: [
        { name: 'Smoky Party Jollof Rice', qty: 2 },
        { name: 'Suya-Spiced Grilled Chicken', qty: 1 },
      ],
    },
    {
      ref: 'OK-2026-0103',
      name: 'Nsikak Udoh (Demo)',
      phone: '07067892233',
      email: 'nsikak.demo@example.com',
      address: 'Pickup at 226 MCC Road',
      notes: '',
      order_type: 'pickup',
      payment_method: 'pay_on_pickup',
      status: 'Delivered',
      daysAgo: 2,
      items: [
        { name: "Oga's Night Feast Platter", qty: 1 },
        { name: 'Flaky Nigerian Meat Pie (2 pcs)', qty: 1 },
      ],
    },
    {
      ref: 'OK-2026-0104',
      name: 'Amina Bello (Demo)',
      phone: '09051234455',
      email: '',
      address: '8 State Housing Estate, Calabar',
      notes: 'Ring bell twice',
      order_type: 'delivery',
      payment_method: 'pay_on_delivery',
      status: 'Out for Delivery',
      daysAgo: 0,
      items: [
        { name: 'Festive Fried Rice & Croaker', qty: 1 },
        { name: 'Sweet Fried Plantain (Dodo)', qty: 1 },
      ],
    },
    {
      ref: 'OK-2026-0105',
      name: 'Tunde Adeyemi (Demo)',
      phone: '08131900001',
      email: 'tunde.demo@example.com',
      address: '19 Etta Agbor Road, Calabar',
      notes: 'No onions in pepper sauce',
      order_type: 'delivery',
      payment_method: 'pay_on_delivery',
      status: 'Preparing',
      daysAgo: 0,
      items: [
        { name: 'Egusi Melon Soup & Golden Eba', qty: 2 },
        { name: 'Peppered Braised Beef', qty: 1 },
      ],
    },
    {
      ref: 'OK-2026-0106',
      name: 'Inemesit Ekpo (Demo)',
      phone: '08098876655',
      email: '',
      address: 'Pickup at 226 MCC Road',
      notes: 'Arriving by 8:30pm',
      order_type: 'pickup',
      payment_method: 'pay_on_pickup',
      status: 'Pending',
      daysAgo: 0,
      items: [
        { name: 'Smoky Party Jollof Rice', qty: 1 },
        { name: 'Creamy Tiger Nut Blend (Kunu Aya)', qty: 2 },
      ],
    },
  ];

  const insertCustomer = db.prepare(
    'INSERT OR IGNORE INTO customers (full_name, phone, email, default_address) VALUES (?, ?, ?, ?)'
  );
  const getCustomer = db.prepare('SELECT id FROM customers WHERE phone = ?');
  const insertOrder = db.prepare(`
    INSERT INTO orders (
      order_ref, customer_id, customer_name, customer_phone, customer_email,
      delivery_address, delivery_notes, order_type, payment_method, status,
      scheduled_for, subtotal, delivery_fee, total_amount, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, datetime('now', ?), datetime('now', ?))
  `);
  const insertItem = db.prepare(`
    INSERT INTO order_items (order_id, meal_id, meal_name, unit_price, quantity, line_total)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const o of demoOrders) {
    insertCustomer.run(o.name, o.phone, o.email, o.address);
    const cust = getCustomer.get(o.phone) as { id: number } | undefined;

    let subtotal = 0;
    const resolvedItems = o.items.map((item) => {
      const m = mealByName.get(item.name);
      const unitPrice = m ? Number(m.price) : 3500;
      const lineTotal = unitPrice * item.qty;
      subtotal += lineTotal;
      return {
        meal_id: m ? m.id : null,
        meal_name: item.name,
        unit_price: unitPrice,
        quantity: item.qty,
        line_total: lineTotal,
      };
    });

    const deliveryFee = o.order_type === 'delivery' ? 1200 : 0;
    const total = subtotal + deliveryFee;
    const dateOffset = `-${o.daysAgo} days`;

    const result = insertOrder.run(
      o.ref,
      cust?.id ?? null,
      o.name,
      o.phone,
      o.email,
      o.address,
      o.notes,
      o.order_type,
      o.payment_method,
      o.status,
      subtotal,
      deliveryFee,
      total,
      dateOffset,
      dateOffset
    );

    const orderId = Number(result.lastInsertRowid);
    for (const item of resolvedItems) {
      insertItem.run(orderId, item.meal_id, item.meal_name, item.unit_price, item.quantity, item.line_total);
    }
  }
}
