import { NextRequest, NextResponse } from "next/server";
import { getUser, hashPassword, verifyPassword } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { z } from "zod";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Le mot de passe actuel est requis"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
});

// POST - Update password
export async function POST(request: NextRequest) {
  const user = await getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = passwordSchema.parse(body);

    const db = getDb();
    const result = await db.execute({
      sql: "SELECT password_hash FROM users WHERE id = ?",
      args: [user.id],
    });
    const currentHash = result.rows[0]?.password_hash as string | undefined;

    if (!currentHash || !(await verifyPassword(validated.currentPassword, currentHash))) {
      return NextResponse.json({ error: "Mot de passe actuel incorrect" }, { status: 400 });
    }

    const newHash = await hashPassword(validated.password);
    await db.execute({
      sql: "UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?",
      args: [newHash, user.id],
    });

    return NextResponse.json({ message: "Mot de passe mis à jour" });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
