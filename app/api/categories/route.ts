import { NextRequest, NextResponse } from "next/server";
import { getUser, isAdmin } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { slugify } from "@/lib/utils";
import { invalidateCategoriesCache } from "@/lib/cache";
import { z } from "zod";

const categorySchema = z.object({
  name: z.string().min(1).max(100),
  display_order: z.number().int().optional(),
});

export async function GET() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rows } = await getDb().execute(
    "SELECT * FROM categories ORDER BY display_order"
  );

  return NextResponse.json({ data: rows });
}

export async function POST(request: NextRequest) {
  const admin = await isAdmin();

  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const validated = categorySchema.parse(body);

    const slug = slugify(validated.name);

    const { rows } = await getDb().execute({
      sql: `INSERT INTO categories (name, slug, display_order) VALUES (?, ?, ?)
            RETURNING *`,
      args: [validated.name, slug, validated.display_order ?? 0],
    });

    invalidateCategoriesCache();
    return NextResponse.json({ data: rows[0] }, { status: 201 });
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
