import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import type { Client } from "@libsql/client";
import { z } from "zod";
import type { Category, Tag, FavoriteMenuWithRecipes, RecipeWithRelations } from "@/types";

const favoriteSchema = z.object({
  recipe_ids: z.array(z.string().uuid()).min(1),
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

export async function GET() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const { rows } = await db.execute({
    sql: "SELECT * FROM favorite_menus WHERE user_id = ?",
    args: [user.id],
  });
  const favorite = rows[0];

  if (!favorite) {
    return NextResponse.json({ data: null });
  }

  const recipeIds = JSON.parse(favorite.recipe_ids as string) as string[];

  let orderedRecipes: RecipeWithRelations[] = [];
  if (recipeIds.length > 0) {
    const placeholders = recipeIds.map(() => "?").join(",");
    const { rows: recipeRows } = await db.execute({
      sql: `SELECT r.*, c.id as cat_id, c.name as cat_name, c.slug as cat_slug,
                   c.display_order as cat_display_order, c.created_at as cat_created_at
            FROM recipes r JOIN categories c ON c.id = r.category_id
            WHERE r.id IN (${placeholders})`,
      args: recipeIds,
    });

    const tagsByRecipe = await fetchTagsByRecipe(db, recipeIds);
    const recipeById = new Map(
      recipeRows.map((row) => {
        const { cat_id, cat_name, cat_slug, cat_display_order, cat_created_at, ...r } = row;
        const category: Category = {
          id: cat_id as string,
          name: cat_name as string,
          slug: cat_slug as string,
          display_order: cat_display_order as number,
          created_at: cat_created_at as string,
        };
        const recipe: RecipeWithRelations = {
          ...(r as unknown as RecipeWithRelations),
          category,
          tags: tagsByRecipe.get(r.id as string) ?? [],
          author: null,
        };
        return [r.id as string, recipe] as const;
      })
    );

    orderedRecipes = recipeIds
      .map((id) => recipeById.get(id))
      .filter((r): r is RecipeWithRelations => Boolean(r));
  }

  const result: FavoriteMenuWithRecipes = {
    id: favorite.id as string,
    user_id: favorite.user_id as string,
    recipes: orderedRecipes,
    created_at: favorite.created_at as string,
    updated_at: favorite.updated_at as string,
  };

  return NextResponse.json({ data: result });
}

export async function POST(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = favoriteSchema.parse(body);
    const db = getDb();

    const placeholders = validated.recipe_ids.map(() => "?").join(",");
    const { rows: existingRecipes } = await db.execute({
      sql: `SELECT id FROM recipes WHERE id IN (${placeholders})`,
      args: validated.recipe_ids,
    });

    if (existingRecipes.length !== validated.recipe_ids.length) {
      return NextResponse.json(
        { error: "Some recipes do not exist" },
        { status: 400 }
      );
    }

    const result = await db.execute({
      sql: `INSERT INTO favorite_menus (user_id, recipe_ids, updated_at)
            VALUES (?, ?, datetime('now'))
            ON CONFLICT(user_id) DO UPDATE SET
              recipe_ids = excluded.recipe_ids,
              updated_at = excluded.updated_at
            RETURNING *`,
      args: [user.id, JSON.stringify(validated.recipe_ids)],
    });

    return NextResponse.json({ data: result.rows[0] });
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

export async function DELETE() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await getDb().execute({
    sql: "DELETE FROM favorite_menus WHERE user_id = ?",
    args: [user.id],
  });

  return NextResponse.json({ success: true });
}
