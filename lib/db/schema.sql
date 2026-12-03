-- ======================
-- À Table ! — Schéma Cloudflare D1 (SQLite)
-- Remplace supabase/schema.sql. Pas de RLS : les règles d'accès
-- ("connecté", "admin", "propriétaire") sont appliquées en code (lib/db/auth.ts
-- et les routes API), cf. tasks/plan.md.
-- ======================

-- ======================
-- USERS (fusionne auth.users + profiles de Supabase)
-- ======================
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  show_images INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ======================
-- SESSIONS
-- ======================
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- ======================
-- LOGIN_ATTEMPTS (rate limiting, survit aux redémarrages serverless)
-- ======================
CREATE TABLE IF NOT EXISTS login_attempts (
  email TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);

-- ======================
-- INVITES (lien d'invitation à usage unique, pas d'email auto)
-- ======================
CREATE TABLE IF NOT EXISTS invites (
  token TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  expires_at TEXT NOT NULL,
  used_at TEXT
);

-- ======================
-- CATEGORIES
-- ======================
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
    substr(hex(randomblob(2)), 2) || '-' ||
    substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' ||
    hex(randomblob(6)))
  ),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO categories (name, slug, display_order) VALUES
  ('Entrée', 'starter', 1),
  ('Plat', 'main', 2),
  ('Dessert', 'dessert', 3),
  ('Apéro', 'appetizer', 4),
  ('Accompagnement', 'side', 5);

-- ======================
-- TAGS
-- ======================
CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
    substr(hex(randomblob(2)), 2) || '-' ||
    substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' ||
    hex(randomblob(6)))
  ),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO tags (name, slug) VALUES
  ('Végétarien', 'vegetarian'),
  ('Végan', 'vegan'),
  ('Sans gluten', 'gluten-free'),
  ('Sans lactose', 'lactose-free'),
  ('Rapide', 'quick'),
  ('Économique', 'budget'),
  ('Familial', 'family'),
  ('Festif', 'festive');

-- ======================
-- RECIPES
-- ponytail: recherche en LIKE simple, pas de FTS5 — un volume de recettes
-- familial ne le justifie pas ; upgrade vers FTS5 si la recherche devient lente.
-- ======================
CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
    substr(hex(randomblob(2)), 2) || '-' ||
    substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' ||
    hex(randomblob(6)))
  ),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  ingredients TEXT,
  instructions TEXT,
  prep_time INTEGER,
  cook_time INTEGER,
  servings INTEGER NOT NULL DEFAULT 4,
  image_url TEXT,
  category_id TEXT NOT NULL REFERENCES categories(id),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_recipes_category ON recipes(category_id);

-- ======================
-- RECIPE_TAGS (table de jonction)
-- ======================
CREATE TABLE IF NOT EXISTS recipe_tags (
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (recipe_id, tag_id)
);
CREATE INDEX IF NOT EXISTS idx_recipe_tags_tag ON recipe_tags(tag_id);

-- ======================
-- FAVORITE_RECIPES (many-to-many utilisateur ↔ recettes favorites)
-- Repris des migrations Supabase 002/004/007/008 : propriété stricte
-- (chaque requête doit filtrer sur user_id = l'utilisateur courant).
-- ======================
CREATE TABLE IF NOT EXISTS favorite_recipes (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
    substr(hex(randomblob(2)), 2) || '-' ||
    substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' ||
    hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, recipe_id)
);
CREATE INDEX IF NOT EXISTS idx_favorite_recipes_user ON favorite_recipes(user_id);

-- ======================
-- FAVORITE_MENUS (un menu favori par utilisateur)
-- recipe_ids : tableau Postgres UUID[] -> JSON text ; parser/sérialiser en app code.
-- ======================
CREATE TABLE IF NOT EXISTS favorite_menus (
  id TEXT PRIMARY KEY DEFAULT (
    lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' ||
    substr(hex(randomblob(2)), 2) || '-' ||
    substr('89ab', abs(random()) % 4 + 1, 1) || substr(hex(randomblob(2)), 2) || '-' ||
    hex(randomblob(6)))
  ),
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  recipe_ids TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
