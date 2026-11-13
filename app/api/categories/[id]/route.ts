import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { invalidateCategoriesCache } from "@/lib/cache";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const db = getDb();

  const { rows } = await db.execute({
    sql: "SELECT COUNT(*) as count FROM recipes WHERE category_id = ?",
    args: [id],
  });
  const count = rows[0]?.count as number;

  if (count && count > 0) {
    return NextResponse.json(
      { error: "Cette catégorie est utilisée par des recettes et ne peut pas être supprimée." },
      { status: 400 }
    );
  }

  await db.execute({ sql: "DELETE FROM categories WHERE id = ?", args: [id] });

  invalidateCategoriesCache();
  return NextResponse.json({ success: true });
}
