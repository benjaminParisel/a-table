import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DeleteTagButton } from "@/components/tags/delete-tag-button";

interface TagWithCount {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  usage_count: number;
}

export default async function AdminTagsPage() {
  const admin = await isAdmin();

  if (!admin) {
    redirect("/recipes");
  }

  const { rows } = await getDb().execute(`
    SELECT t.*, COUNT(rt.recipe_id) as usage_count
    FROM tags t
    LEFT JOIN recipe_tags rt ON rt.tag_id = t.id
    GROUP BY t.id
    ORDER BY t.name
  `);
  const tags = rows as unknown as TagWithCount[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Tags</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Liste des tags</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {tags?.map((tag) => {
              const usageCount = tag.usage_count || 0;
              return (
                <div
                  key={tag.id}
                  className="flex items-center justify-between py-4"
                >
                  <div>
                    <p className="font-medium">{tag.name}</p>
                    <p className="text-sm text-muted-foreground">{tag.slug}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <p className="text-sm text-muted-foreground">
                      {usageCount} recette{usageCount !== 1 ? "s" : ""}
                    </p>
                    <DeleteTagButton
                      tagId={tag.id}
                      tagName={tag.name}
                      usageCount={usageCount}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
