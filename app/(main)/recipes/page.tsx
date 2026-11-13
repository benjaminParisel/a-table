import Link from "next/link";
import { Plus } from "lucide-react";
import { getDb } from "@/lib/turso/client";
import { Button } from "@/components/ui/button";
import { RecipeList } from "@/components/recipes/recipe-list";
import { RecipeFilters } from "@/components/recipes/recipe-filters";
import { getCategories, getTags } from "@/lib/cache";
import type { RecipeWithRelations, Recipe, Category, Tag } from "@/types";

interface SearchParams {
  search?: string;
  categories?: string;
  tags?: string;
  prepTimeMax?: string;
  cookTimeMax?: string;
  authors?: string;
}

export default async function RecipesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const db = getDb();

  // Fetch categories and tags
  const [categories, tags] = await Promise.all([getCategories(), getTags()]);

  // Authors dropdown : tous les créateurs de recettes (superset des auteurs filtrés)
  const creatorIdsResult = await db.execute(
    "SELECT DISTINCT created_by FROM recipes WHERE created_by IS NOT NULL"
  );
  const creatorIds = creatorIdsResult.rows.map((r) => r.created_by as string);

  let authors: { id: string; display_name: string | null; email: string }[] = [];
  if (creatorIds.length > 0) {
    const placeholders = creatorIds.map(() => "?").join(",");
    const authorsResult = await db.execute({
      sql: `SELECT id, display_name, email FROM users WHERE id IN (${placeholders}) ORDER BY display_name`,
      args: creatorIds,
    });
    authors = authorsResult.rows as unknown as typeof authors;
  }
  const authorById = new Map(authors.map((a) => [a.id, a]));

  // Construction dynamique du WHERE
  const where: string[] = [];
  const args: (string | number)[] = [];

  if (params.search) {
    where.push("(title LIKE ? OR ingredients LIKE ?)");
    args.push(`%${params.search}%`, `%${params.search}%`);
  }

  if (params.categories) {
    const categorySlugs = params.categories.split(",");
    const categoryIds = categories
      ?.filter((c) => categorySlugs.includes(c.slug))
      .map((c) => c.id) || [];
    if (categoryIds.length > 0) {
      where.push(`category_id IN (${categoryIds.map(() => "?").join(",")})`);
      args.push(...categoryIds);
    }
  }

  if (params.prepTimeMax) {
    if (params.prepTimeMax.endsWith("+")) {
      const minTime = parseInt(params.prepTimeMax.slice(0, -1));
      where.push("prep_time > ?");
      args.push(minTime);
    } else if (params.prepTimeMax.includes("-")) {
      const [min, max] = params.prepTimeMax.split("-").map(Number);
      where.push("prep_time >= ? AND prep_time < ?");
      args.push(min, max);
    }
  }

  if (params.cookTimeMax) {
    if (params.cookTimeMax.endsWith("+")) {
      const minTime = parseInt(params.cookTimeMax.slice(0, -1));
      where.push("cook_time > ?");
      args.push(minTime);
    } else if (params.cookTimeMax.includes("-")) {
      const [min, max] = params.cookTimeMax.split("-").map(Number);
      where.push("cook_time >= ? AND cook_time < ?");
      args.push(min, max);
    }
  }

  if (params.authors) {
    const authorIds = params.authors.split(",");
    where.push(`created_by IN (${authorIds.map(() => "?").join(",")})`);
    args.push(...authorIds);
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const recipesResult = await db.execute({
    sql: `SELECT * FROM recipes ${whereClause} ORDER BY created_at DESC`,
    args,
  });

  const recipeRows = recipesResult.rows as unknown as Recipe[];
  const recipeIds = recipeRows.map((r) => r.id);

  const tagsByRecipe = new Map<string, Tag[]>();
  if (recipeIds.length > 0) {
    const placeholders = recipeIds.map(() => "?").join(",");
    const recipeTagsResult = await db.execute({
      sql: `SELECT rt.recipe_id, t.* FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id
            WHERE rt.recipe_id IN (${placeholders})`,
      args: recipeIds,
    });
    for (const row of recipeTagsResult.rows) {
      const { recipe_id, ...tag } = row;
      const key = recipe_id as string;
      if (!tagsByRecipe.has(key)) tagsByRecipe.set(key, []);
      tagsByRecipe.get(key)!.push(tag as unknown as Tag);
    }
  }

  const categoryById = new Map((categories ?? []).map((c) => [c.id, c as Category]));

  let recipes: RecipeWithRelations[] = recipeRows.map((r) => ({
    ...r,
    category: categoryById.get(r.category_id)!,
    tags: tagsByRecipe.get(r.id) ?? [],
    author: (r.created_by ? authorById.get(r.created_by) ?? null : null) as RecipeWithRelations["author"],
  }));

  // Filter by tags (client-side since it's a many-to-many relation)
  if (params.tags) {
    const tagSlugs = params.tags.split(",");
    recipes = recipes.filter((r) =>
      tagSlugs.some((slug) => r.tags.some((t) => t.slug === slug))
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Toutes les recettes</h1>
          <p className="text-sm text-muted-foreground">
            {recipes.length} {recipes.length <= 1 ? "recette" : "recettes"}
          </p>
        </div>
        <Button asChild>
          <Link href="/recipes/new">
            <Plus className="mr-2 h-4 w-4" />
            Nouvelle recette
          </Link>
        </Button>
      </div>

      <RecipeFilters
        categories={categories || []}
        tags={tags || []}
        authors={authors || []}
      />

      <RecipeList recipes={recipes} />
    </div>
  );
}
