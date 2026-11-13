import { getCategories, getTags } from "@/lib/cache";
import { RecipeForm } from "@/components/recipes/recipe-form";

export default async function NewRecipePage() {
  const [categories, tags] = await Promise.all([getCategories(), getTags()]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">Nouvelle recette</h1>
      <RecipeForm categories={categories || []} tags={tags || []} />
    </div>
  );
}
