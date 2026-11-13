import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import type { Client } from "@libsql/client";
import { z } from "zod";
import type { Category, Tag, RecipeWithRelations } from "@/types";

const menuSchema = z.object({
  categories: z.array(z.string()).min(1),
  count: z.number().min(1).max(5).default(1),
});

async function fetchTagsByRecipe(
  db: Client,
  recipeIds: string[]
): Promise<Map<string, Tag[]>> {
  const map = new Map<string, Tag[]>();
  if (recipeIds.length === 0) return map;

  const placeholders = recipeIds.map(() => "?").join(",");
  const { rows } = await db.execute({
    sql: `SELECT rt.recipe_id as recipe_id, t.* FROM recipe_tags rt
          JOIN tags t ON t.id = rt.tag_id
          WHERE rt.recipe_id IN (${placeholders})`,
    args: recipeIds,
  });

  for (const row of rows) {
    const recipeId = row.recipe_id as string;
    const { recipe_id: _recipeId, ...tag } = row;
    void _recipeId;
    const list = map.get(recipeId) ?? [];
    list.push(tag as unknown as Tag);
    map.set(recipeId, list);
  }
  return map;
}

export async function POST(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = menuSchema.parse(body);
    const db = getDb();

    const placeholders = validated.categories.map(() => "?").join(",");
    const { rows: categoryRows } = await db.execute({
      sql: `SELECT * FROM categories WHERE slug IN (${placeholders})`,
      args: validated.categories,
    });

    if (categoryRows.length === 0) {
      return NextResponse.json(
        { error: "No valid categories found" },
        { status: 400 }
      );
    }

    const categories = categoryRows as unknown as Category[];

    // Fetch all recipes for each category once
    const recipesByCategory = new Map<string, RecipeWithRelations[]>();

    for (const category of categories) {
      const { rows: recipeRows } = await db.execute({
        sql: "SELECT * FROM recipes WHERE category_id = ?",
        args: [category.id],
      });

      if (recipeRows.length === 0) continue;

      const recipeIds = recipeRows.map((r) => r.id as string);
      const tagsByRecipe = await fetchTagsByRecipe(db, recipeIds);

      const transformedRecipes: RecipeWithRelations[] = recipeRows.map((r) => ({
        ...(r as unknown as RecipeWithRelations),
        category,
        tags: tagsByRecipe.get(r.id as string) ?? [],
        author: null,
      }));

      recipesByCategory.set(category.slug, transformedRecipes);
    }

    // Get category display order for sorting (already have it on `categories`)
    const orderMap = new Map(categories.map((c) => [c.slug, c.display_order]));

    // Generate multiple menus
    const menus: RecipeWithRelations[][] = [];
    const menuCount = validated.count;

    for (let i = 0; i < menuCount; i++) {
      const menu: RecipeWithRelations[] = [];

      for (const category of categories) {
        const categoryRecipes = recipesByCategory.get(category.slug);
        if (categoryRecipes && categoryRecipes.length > 0) {
          const randomIndex = Math.floor(Math.random() * categoryRecipes.length);
          menu.push(categoryRecipes[randomIndex]);
        }
      }

      menu.sort(
        (a, b) =>
          (orderMap.get(a.category.slug) || 0) - (orderMap.get(b.category.slug) || 0)
      );

      menus.push(menu);
    }

    return NextResponse.json({
      menus,
      generated_at: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
