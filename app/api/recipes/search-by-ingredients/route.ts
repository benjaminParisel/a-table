import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { getCategories } from "@/lib/cache";
import { z } from "zod";
import type { Category, Tag, RecipeWithRelations, IngredientSearchResult } from "@/types";

const searchSchema = z.object({
  ingredients: z.array(z.string().min(1)).min(1),
});

const COMBINING_DIACRITICS = new RegExp("[̀-ͯ]", "g");

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(COMBINING_DIACRITICS, "")
    .trim();
}

function ingredientContains(ingredientLine: string, searchTerm: string): boolean {
  const normalizedLine = normalizeText(ingredientLine);
  const normalizedSearch = normalizeText(searchTerm);
  return normalizedLine.includes(normalizedSearch);
}

export async function POST(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = searchSchema.parse(body);

    const db = getDb();
    const recipesResult = await db.execute("SELECT * FROM recipes");
    const recipes = recipesResult.rows;

    if (recipes.length === 0) {
      return NextResponse.json({ data: [] });
    }

    const recipeIds = recipes.map((r) => r.id as string);
    const placeholders = recipeIds.map(() => "?").join(",");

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

    const categories = await getCategories();
    const categoryById = new Map((categories ?? []).map((c) => [c.id, c]));

    const results: IngredientSearchResult[] = [];

    for (const recipe of recipes) {
      if (!recipe.ingredients) continue;

      const recipeIngredients: string[] = (recipe.ingredients as string)
        .split("\n")
        .filter(Boolean);
      const matchedIngredients: string[] = [];

      for (const searchIngredient of validated.ingredients) {
        const found = recipeIngredients.some((line) =>
          ingredientContains(line, searchIngredient)
        );
        if (found) {
          matchedIngredients.push(searchIngredient);
        }
      }

      if (matchedIngredients.length === validated.ingredients.length) {
        const recipeWithRelations: RecipeWithRelations = {
          ...(recipe as unknown as RecipeWithRelations),
          category: categoryById.get(recipe.category_id as string) as Category,
          tags: tagsByRecipe.get(recipe.id as string) ?? [],
          author: null,
        };

        results.push({
          recipe: recipeWithRelations,
          matchedIngredients,
          matchCount: matchedIngredients.length,
        });
      }
    }

    results.sort((a, b) => {
      const aIngredientCount = a.recipe.ingredients?.split("\n").filter(Boolean).length || 0;
      const bIngredientCount = b.recipe.ingredients?.split("\n").filter(Boolean).length || 0;
      return aIngredientCount - bIngredientCount;
    });

    return NextResponse.json({ data: results });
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
