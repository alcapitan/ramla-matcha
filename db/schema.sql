-- Ramla رملة Matcha — Schéma SQLite complet
-- Exécuté automatiquement au démarrage (idempotent).

/* ---------- Produits ---------- */
CREATE TABLE IF NOT EXISTS products (
  id               TEXT PRIMARY KEY,
  category         TEXT NOT NULL DEFAULT 'accessory'
                   CHECK (category IN ('matcha', 'accessory', 'bundle')),
  price            INTEGER NOT NULL CHECK (price >= 0),
  compare_at_price INTEGER CHECK (compare_at_price IS NULL OR compare_at_price >= price),
  stock            INTEGER CHECK (stock IS NULL OR stock >= 0), -- NULL = non suivi / illimité, 0 = rupture
  active           INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  featured         INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
  badge            TEXT CHECK (badge IS NULL OR badge IN ('bestseller', 'essential', 'new')),
  weight_grams     INTEGER CHECK (weight_grams IS NULL OR weight_grams > 0),
  sort_order       INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS product_translations (
  product_id        TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  lang              TEXT NOT NULL, -- ex: 'en', 'ar', 'fr'
  name              TEXT NOT NULL,
  short_description TEXT NOT NULL DEFAULT '',
  description       TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (product_id, lang)
);

CREATE TABLE IF NOT EXISTS product_images (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  alt        TEXT NOT NULL DEFAULT '',
  position   INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_products_active_order
  ON products (active, sort_order, id);

CREATE INDEX IF NOT EXISTS idx_product_images_product_pos
  ON product_images (product_id, position, id);

/* ---------- Tarifs de livraison (58 wilayas) ---------- */
CREATE TABLE IF NOT EXISTS delivery_rates (
  wilaya_code INTEGER PRIMARY KEY CHECK (wilaya_code BETWEEN 1 AND 58),
  name        TEXT NOT NULL,
  name_ar     TEXT NOT NULL,
  home_fee    INTEGER NOT NULL CHECK (home_fee >= 0),
  desk_fee    INTEGER CHECK (desk_fee IS NULL OR desk_fee >= 0), -- NULL = Stop desk indisponible
  carrier     TEXT NOT NULL DEFAULT 'RedEx',
  active      INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

/* ---------- Abonnées newsletter & Codes promo ---------- */
CREATE TABLE IF NOT EXISTS subscribers (
  email           TEXT PRIMARY KEY,
  lang            TEXT NOT NULL DEFAULT 'en',
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unsubscribed_at TEXT
);

CREATE TABLE IF NOT EXISTS promo_codes (
  code             TEXT PRIMARY KEY,
  percent          INTEGER NOT NULL CHECK (percent BETWEEN 1 AND 100),
  max_uses         INTEGER CHECK (max_uses IS NULL OR max_uses >= 1), -- NULL = illimité, 1 = usage unique
  uses_count       INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
  expires_at       TEXT,
  active           INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  subscriber_email TEXT REFERENCES subscribers(email) ON DELETE SET NULL,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_promo_codes_subscriber
  ON promo_codes (subscriber_email);

/* ---------- Commandes & lignes de commande ---------- */
CREATE TABLE IF NOT EXISTS orders (
  seq               INTEGER PRIMARY KEY AUTOINCREMENT,
  id                TEXT NOT NULL UNIQUE,
  status            TEXT NOT NULL DEFAULT 'new'
                    CHECK (status IN ('new', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  lang              TEXT NOT NULL DEFAULT 'en',
  first_name        TEXT NOT NULL,
  last_name         TEXT NOT NULL,
  phone             TEXT NOT NULL,
  email             TEXT NOT NULL DEFAULT '',
  commune           TEXT NOT NULL,
  address           TEXT NOT NULL,
  notes             TEXT NOT NULL DEFAULT '',
  wilaya_code       INTEGER NOT NULL,
  wilaya_name       TEXT NOT NULL,
  delivery_type     TEXT NOT NULL CHECK (delivery_type IN ('home', 'desk')),
  subtotal          INTEGER NOT NULL CHECK (subtotal >= 0),
  discount          INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0),
  promo_code        TEXT,
  delivery_fee      INTEGER NOT NULL CHECK (delivery_fee >= 0),
  total             INTEGER NOT NULL CHECK (total >= 0),
  whatsapp_link     TEXT NOT NULL,
  terms_accepted_at TEXT NOT NULL,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at        TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id     TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   TEXT NOT NULL,
  product_name TEXT NOT NULL,
  qty          INTEGER NOT NULL CHECK (qty >= 1),
  unit_price   INTEGER NOT NULL CHECK (unit_price >= 0),
  line_total   INTEGER NOT NULL CHECK (line_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_orders_status_seq
  ON orders (status, seq DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id
  ON order_items (order_id);

/* ---------- Paramètres globaux (bannière, réseaux, légal) ---------- */
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

/* ---------- Sessions administrateur ---------- */
CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires
  ON admin_sessions (expires_at);
