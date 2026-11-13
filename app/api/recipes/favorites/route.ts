import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { z } from "zod";
import type { Category, Tag, RecipeWithRelations } from "@/types";

const favoriteSchema = z.object({
  recipe_id: z.string().uuid(),
});

// GET - Fetch all favorite recipes for current user
export async function GET() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = getDb();
    const favResult = await db.execute({
      sql: "SELECT recipe_id FROM favorite_recipes WHERE user_id = ?",
      args: [user.id],
    });

    const recipeIds = favResult.rows.map((r) => r.recipe_id as string);
    if (recipeIds.length === 0) {
      return NextResponse.json({ recipes: [], recipe_ids: [] });
    }

    const placeholders = recipeIds.map(() => "?").join(",");
    const recipesResult = await db.execute({
      sql: `SELECT * FROM recipes WHERE id IN (${placeholders}) ORDER BY created_at DESC`,
      args: recipeIds,
    });

    const tagsResult = await db.execute({
      sql: `SELECT rt.recipe_id, t.* FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id
            WHERE rt.recipe_id IN (${placeholders})`,
      args: recipeIds,
    });
    const tagsByRecipe = new Map<string, Tag[]>();
    for (const row of tagsResult.rows) {
      const { recipe_id, ...tag } = row;
      const key = recipe_id as string;
      if (!tagsByRecipe.has(key)) tagsByRecipe.set(key, []);
      tagsByRecipe.get(key)!.push(tag as unknown as Tag);
    }

    const categoriesResult = await db.execute("SELECT * FROM categories");
    const categoryById = new Map(
      categoriesResult.rows.map((c) => [c.id as string, c as unknown as Category])
    );

    const transformedRecipes: RecipeWithRelations[] = recipesResult.rows.map((r) => ({
      ...(r as unknown as RecipeWithRelations),
      category: categoryById.get(r.category_id as string) as Category,
      tags: tagsByRecipe.get(r.id as string) ?? [],
      author: null,
    }));

    return NextResponse.json({
      recipes: transformedRecipes,
      recipe_ids: recipeIds,
    });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST - Add a recipe to favorites
export async function POST(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = favoriteSchema.parse(body);
    const db = getDb();

    const recipe = await db.execute({
      sql: "SELECT id FROM recipes WHERE id = ?",
      args: [validated.recipe_id],
    });
    if (recipe.rows.length === 0) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }

    // Déjà en favoris -> pas d'erreur (equivalent du 23505 Postgres ignoré cote Supabase)
    await db.execute({
      sql: "INSERT OR IGNORE INTO favorite_recipes (user_id, recipe_id) VALUES (?, ?)",
      args: [user.id, validated.recipe_id],
    });

    return NextResponse.json({ message: "Added to favorites" });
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

// DELETE - Remove a recipe from favorites
export async function DELETE(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = favoriteSchema.parse(body);

    await getDb().execute({
      sql: "DELETE FROM favorite_recipes WHERE user_id = ? AND recipe_id = ?",
      args: [user.id, validated.recipe_id],
    });

    return NextResponse.json({ message: "Removed from favorites" });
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
