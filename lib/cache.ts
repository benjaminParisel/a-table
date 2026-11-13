import { revalidateTag } from "next/cache";
import { getDb } from "@/lib/turso/client";
import type { Category, Tag } from "@/types";

// Cache tags for granular invalidation
export const CACHE_TAGS = {
  recipes: "recipes",
  categories: "categories",
  tags: "tags",
} as const;

// Fetch categories (requires authentication)
export async function getCategories(): Promise<Category[] | null> {
  const { rows } = await getDb().execute(
    "SELECT * FROM categories ORDER BY display_order"
  );
  return rows as unknown as Category[];
}

// Fetch tags (requires authentication)
export async function getTags(): Promise<Tag[] | null> {
  const { rows } = await getDb().execute("SELECT * FROM tags ORDER BY name");
  return rows as unknown as Tag[];
}

// Invalidate cache functions
export function invalidateRecipesCache() {
  revalidateTag(CACHE_TAGS.recipes, { expire: 0 });
}

export function invalidateCategoriesCache() {
  revalidateTag(CACHE_TAGS.categories, { expire: 0 });
}

export function invalidateTagsCache() {
  revalidateTag(CACHE_TAGS.tags, { expire: 0 });
}

export function invalidateAllCache() {
  revalidateTag(CACHE_TAGS.recipes, { expire: 0 });
  revalidateTag(CACHE_TAGS.categories, { expire: 0 });
  revalidateTag(CACHE_TAGS.tags, { expire: 0 });
}
