import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { z } from "zod";

const updateProfileSchema = z.object({
  display_name: z.string().max(100).optional().nullable(),
  show_images: z.boolean().optional(),
});

// GET - Fetch current user profile
export async function GET() {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ profile: user });
}

// PATCH - Update current user profile
export async function PATCH(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = updateProfileSchema.parse(body);

    const fields: string[] = [];
    const args: (string | number | null)[] = [];
    if (validated.display_name !== undefined) {
      fields.push("display_name = ?");
      args.push(validated.display_name);
    }
    if (validated.show_images !== undefined) {
      fields.push("show_images = ?");
      args.push(validated.show_images ? 1 : 0);
    }
    fields.push("updated_at = datetime('now')");
    args.push(user.id);

    const result = await getDb().execute({
      sql: `UPDATE users SET ${fields.join(", ")} WHERE id = ?
            RETURNING id, email, display_name, role, show_images, created_at, updated_at`,
      args,
    });

    return NextResponse.json({ profile: result.rows[0] });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues }, { status: 400 });
    }
    console.error("Profile update error:", error);
    const message = error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
