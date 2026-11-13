import { notFound } from "next/navigation";
import { getDb } from "@/lib/turso/client";
import { getCategories, getTags } from "@/lib/cache";
import { RecipeForm } from "@/components/recipes/recipe-form";
import type { Recipe, Tag } from "@/types";

interface RecipeWithTags extends Recipe {
  tags: { tag: Tag }[];
}

export default async function EditRecipePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const db = getDb();

  const [recipeResult, recipeTagsResult, categories, tags, authorsResult] = await Promise.all([
    db.execute({ sql: "SELECT * FROM recipes WHERE id = ?", args: [id] }),
    db.execute({
      sql: "SELECT t.* FROM recipe_tags rt JOIN tags t ON t.id = rt.tag_id WHERE rt.recipe_id = ?",
      args: [id],
    }),
    getCategories(),
    getTags(),
    db.execute("SELECT id, display_name, email FROM users ORDER BY display_name"),
  ]);

  const recipeRow = recipeResult.rows[0];
  const authors = authorsResult.rows as unknown as {
    id: string;
    display_name: string | null;
    email: string;
  }[];

  if (!recipeRow) {
    notFound();
  }

  const recipe: RecipeWithTags = {
    ...(recipeRow as unknown as Recipe),
    tags: recipeTagsResult.rows.map((t) => ({ tag: t as unknown as Tag })),
  };

  const recipeWithTags = {
    id: recipe.id,
    title: recipe.title,
    slug: recipe.slug,
    description: recipe.description,
    ingredients: recipe.ingredients,
    instructions: recipe.instructions,
    prep_time: recipe.prep_time,
    cook_time: recipe.cook_time,
    servings: recipe.servings,
    image_url: recipe.image_url,
    category_id: recipe.category_id,
    created_by: recipe.created_by,
    created_at: recipe.created_at,
    updated_at: recipe.updated_at,
    tags: recipe.tags.map((t) => t.tag),
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">Modifier la recette</h1>
      <RecipeForm
        categories={categories || []}
        tags={tags || []}
        authors={authors || []}
        recipe={recipeWithTags}
      />
    </div>
  );
}
