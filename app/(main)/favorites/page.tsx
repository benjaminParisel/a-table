import { Heart } from "lucide-react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { RecipeList } from "@/components/recipes/recipe-list";
import type { RecipeWithRelations, Category, Tag } from "@/types";

export default async function FavoritesPage() {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const db = getDb();

  // Les favoris sont strictement scopés à l'utilisateur courant (favorite_recipes.user_id).
  const { rows: favorites } = await db.execute({
    sql: "SELECT recipe_id FROM favorite_recipes WHERE user_id = ?",
    args: [user.id],
  });
  const recipeIds = favorites.map((f) => f.recipe_id as string);

  let recipes: RecipeWithRelations[] = [];

  if (recipeIds.length > 0) {
    const placeholders = recipeIds.map(() => "?").join(",");
    const { rows: recipeRows } = await db.execute({
      sql: `SELECT r.*, c.id as cat_id, c.name as cat_name, c.slug as cat_slug,
                   c.display_order as cat_display_order, c.created_at as cat_created_at
            FROM recipes r JOIN categories c ON c.id = r.category_id
            WHERE r.id IN (${placeholders})
            ORDER BY r.created_at DESC`,
      args: recipeIds,
    });

    const { rows: tagRows } = await db.execute({
      sql: `SELECT rt.recipe_id as recipe_id, t.* FROM recipe_tags rt
            JOIN tags t ON t.id = rt.tag_id
            WHERE rt.recipe_id IN (${placeholders})`,
      args: recipeIds,
    });
    const tagsByRecipe = new Map<string, Tag[]>();
    for (const row of tagRows) {
      const recipeId = row.recipe_id as string;
      const { recipe_id: _recipeId, ...tag } = row;
      void _recipeId;
      const list = tagsByRecipe.get(recipeId) ?? [];
      list.push(tag as unknown as Tag);
      tagsByRecipe.set(recipeId, list);
    }

    recipes = recipeRows.map((r) => {
      const category: Category = {
        id: r.cat_id as string,
        name: r.cat_name as string,
        slug: r.cat_slug as string,
        display_order: r.cat_display_order as number,
        created_at: r.cat_created_at as string,
      };
      return {
        ...(r as unknown as RecipeWithRelations),
        category,
        tags: tagsByRecipe.get(r.id as string) ?? [],
        author: null,
      };
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Heart className="h-8 w-8 text-red-500 fill-red-500" />
        <h1 className="text-3xl font-bold">Mes favoris</h1>
      </div>

      {recipes.length === 0 ? (
        <div className="text-center py-12">
          <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold mb-2">Aucune recette favorite</h2>
          <p className="text-muted-foreground">
            Cliquez sur le coeur des recettes pour les ajouter à vos favoris.
          </p>
        </div>
      ) : (
        <>
          <p className="text-muted-foreground">
            {recipes.length} recette{recipes.length > 1 ? "s" : ""} favorite{recipes.length > 1 ? "s" : ""}
          </p>
          <RecipeList recipes={recipes} />
        </>
      )}
    </div>
  );
}
