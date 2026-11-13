import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { invalidateTagsCache } from "@/lib/cache";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // ON DELETE CASCADE sur recipe_tags.tag_id supprime les associations.
  await getDb().execute({ sql: "DELETE FROM tags WHERE id = ?", args: [id] });

  invalidateTagsCache();
  return NextResponse.json({ success: true });
}
