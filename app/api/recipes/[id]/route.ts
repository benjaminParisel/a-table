import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { invalidateRecipesCache, getCategories } from "@/lib/cache";
import { slugify } from "@/lib/utils";
import { z } from "zod";

const recipeSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  ingredients: z.string().nullable().optional(),
  instructions: z.string().nullable().optional(),
  prep_time: z.number().int().positive().nullable().optional(),
  cook_time: z.number().int().positive().nullable().optional(),
  servings: z.number().int().positive().default(4),
  image_url: z.string().url().nullable().optional(),
  category_id: z.string().uuid(),
  tag_ids: z.array(z.string().uuid()).optional(),
  created_by: z.string().uuid().optional(),
});

async function fetchTags(recipeId: string) {
  const result = await getDb().execute({
    sql: `SELECT t.* FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id WHERE rt.recipe_id = ?`,
    args: [recipeId],
  });
  return result.rows;
}

async function fetchAuthor(userId: string | null) {
  if (!userId) return null;
  const result = await getDb().execute({
    sql: "SELECT id, email, display_name, role, show_images, created_at, updated_at FROM users WHERE id = ?",
    args: [userId],
  });
  return result.rows[0] ?? null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await getDb().execute({
    sql: "SELECT * FROM recipes WHERE id = ?",
    args: [id],
  });
  const recipe = result.rows[0];

  if (!recipe) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const [tags, author, categories] = await Promise.all([
    fetchTags(id),
    fetchAuthor(recipe.created_by as string | null),
    getCategories(),
  ]);
  const category = (categories ?? []).find((c) => c.id === recipe.category_id) ?? null;

  return NextResponse.json({ data: { ...recipe, category, tags, author } });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = recipeSchema.parse(body);
    const { tag_ids, ...recipeData } = validated;

    const db = getDb();

    const currentResult = await db.execute({
      sql: "SELECT title, slug FROM recipes WHERE id = ?",
      args: [id],
    });
    const current = currentResult.rows[0];

    if (!current) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }

    let slug = current.slug as string;
    if (validated.title !== current.title) {
      slug = slugify(validated.title);
      const existing = await db.execute({
        sql: "SELECT slug FROM recipes WHERE slug = ? AND id != ?",
        args: [slug, id],
      });
      if (existing.rows.length > 0) {
        slug = `${slug}-${Date.now()}`;
      }
    }

    const result = await db.execute({
      sql: `UPDATE recipes SET
              title = ?, description = ?, ingredients = ?, instructions = ?,
              prep_time = ?, cook_time = ?, servings = ?, image_url = ?,
              category_id = ?, slug = ?, updated_at = datetime('now')
            WHERE id = ? RETURNING *`,
      args: [
        recipeData.title,
        recipeData.description ?? null,
        recipeData.ingredients ?? null,
        recipeData.instructions ?? null,
        recipeData.prep_time ?? null,
        recipeData.cook_time ?? null,
        recipeData.servings,
        recipeData.image_url ?? null,
        recipeData.category_id,
        slug,
        id,
      ],
    });
    const recipe = result.rows[0];

    if (tag_ids !== undefined) {
      const ops = [{ sql: "DELETE FROM recipe_tags WHERE recipe_id = ?", args: [id] }];
      for (const tag_id of tag_ids) {
        ops.push({ sql: "INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)", args: [id, tag_id] });
      }
      await db.batch(ops);
    }

    invalidateRecipesCache();

    return NextResponse.json({ data: recipe });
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await getDb().execute({ sql: "DELETE FROM recipes WHERE id = ?", args: [id] });

  invalidateRecipesCache();

  return NextResponse.json({ success: true });
}
