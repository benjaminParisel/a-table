import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { slugify } from "@/lib/utils";
import { invalidateTagsCache } from "@/lib/cache";
import { z } from "zod";

const tagSchema = z.object({
  name: z.string().min(1).max(100),
});

export async function GET() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { rows } = await getDb().execute("SELECT * FROM tags ORDER BY name");

  return NextResponse.json({ data: rows });
}

export async function POST(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = tagSchema.parse(body);

    const slug = slugify(validated.name);

    const { rows } = await getDb().execute({
      sql: "INSERT INTO tags (name, slug) VALUES (?, ?) RETURNING *",
      args: [validated.name, slug],
    });

    invalidateTagsCache();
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
