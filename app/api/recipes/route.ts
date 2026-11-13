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
});

export async function GET(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const search = searchParams.get("search");
  const category = searchParams.get("category");
  const page = parseInt(searchParams.get("page") || "1");
  const limit = parseInt(searchParams.get("limit") || "20");

  const db = getDb();
  const where: string[] = [];
  const args: (string | number)[] = [];

  if (search) {
    where.push("(title LIKE ? OR ingredients LIKE ?)");
    args.push(`%${search}%`, `%${search}%`);
  }

  if (category) {
    where.push("category_id IN (SELECT id FROM categories WHERE slug = ?)");
    args.push(category);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const countResult = await db.execute({
    sql: `SELECT COUNT(*) as count FROM recipes ${whereClause}`,
    args,
  });
  const count = Number(countResult.rows[0]?.count ?? 0);

  const recipesResult = await db.execute({
    sql: `SELECT * FROM recipes ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    args: [...args, limit, (page - 1) * limit],
  });

  const recipeIds = recipesResult.rows.map((r) => r.id as string);
  const [tagsByRecipe, categories] = await Promise.all([
    fetchTagsByRecipe(recipeIds),
    getCategories(),
  ]);
  const categoryById = new Map((categories ?? []).map((c) => [c.id, c]));

  const data = recipesResult.rows.map((r) => ({
    ...r,
    category: categoryById.get(r.category_id as string) ?? null,
    tags: tagsByRecipe.get(r.id as string) ?? [],
  }));

  return NextResponse.json({
    data,
    total: count,
    page,
    limit,
    totalPages: Math.ceil(count / limit),
  });
}

async function fetchTagsByRecipe(recipeIds: string[]) {
  const map = new Map<string, unknown[]>();
  if (recipeIds.length === 0) return map;

  const placeholders = recipeIds.map(() => "?").join(",");
  const result = await getDb().execute({
    sql: `SELECT rt.recipe_id, t.* FROM recipe_tags rt
          JOIN tags t ON t.id = rt.tag_id
          WHERE rt.recipe_id IN (${placeholders})`,
    args: recipeIds,
  });

  for (const row of result.rows) {
    const recipeId = row.recipe_id as string;
    const { recipe_id: _recipeId, ...tag } = row;
    if (!map.has(recipeId)) map.set(recipeId, []);
    map.get(recipeId)!.push(tag);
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
    const validated = recipeSchema.parse(body);
    const { tag_ids, ...recipeData } = validated;

    const db = getDb();

    let slug = slugify(validated.title);
    const existing = await db.execute({
      sql: "SELECT slug FROM recipes WHERE slug = ?",
      args: [slug],
    });
    if (existing.rows.length > 0) {
      slug = `${slug}-${Date.now()}`;
    }

    const result = await db.execute({
      sql: `INSERT INTO recipes
              (title, description, ingredients, instructions, prep_time, cook_time,
               servings, image_url, category_id, created_by, slug)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            RETURNING *`,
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
        user.id,
        slug,
      ],
    });
    const recipe = result.rows[0];

    if (tag_ids && tag_ids.length > 0) {
      await db.batch(
        tag_ids.map((tag_id) => ({
          sql: "INSERT INTO recipe_tags (recipe_id, tag_id) VALUES (?, ?)",
          args: [recipe.id as string, tag_id],
        }))
      );
    }

    invalidateRecipesCache();

    return NextResponse.json({ data: recipe }, { status: 201 });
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
