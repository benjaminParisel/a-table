import { getDb } from "@/lib/turso/client";
import { MenuGenerator } from "@/components/menu/menu-generator";
import type { Category } from "@/types";

interface CategoryWithCount extends Category {
  recipe_count: number;
}

export default async function MenuPage() {
  const { rows } = await getDb().execute(
    `SELECT c.*, COUNT(r.id) as recipe_count
     FROM categories c
     LEFT JOIN recipes r ON r.category_id = c.id
     GROUP BY c.id
     ORDER BY c.display_order`
  );

  const categoriesWithCount = rows.map((c) => ({
    id: c.id as string,
    name: c.name as string,
    slug: c.slug as string,
    display_order: c.display_order as number,
    created_at: c.created_at as string,
    recipe_count: Number(c.recipe_count) || 0,
  })) satisfies CategoryWithCount[];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold">Générateur de Menu</h1>
        <p className="text-muted-foreground">
          Laissez le hasard vous inspirer pour votre prochain repas !
        </p>
      </div>

      <MenuGenerator categories={categoriesWithCount} />
    </div>
  );
}
