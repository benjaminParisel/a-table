import { NextRequest, NextResponse } from "next/server";
import { isAdmin, getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { z } from "zod";

const updateRoleSchema = z.object({
  role: z.enum(["user", "admin"]),
});

// PATCH - Modifier le rôle d'un utilisateur
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const currentUser = await getUser();
  if (currentUser?.id === id) {
    return NextResponse.json(
      { error: "Vous ne pouvez pas modifier votre propre rôle" },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const validated = updateRoleSchema.parse(body);

    const result = await getDb().execute({
      sql: `UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?
            RETURNING id, email, display_name, role, show_images, created_at, updated_at`,
      args: [validated.role, id],
    });

    if (result.rows.length === 0) {
      return NextResponse.json({ error: "Utilisateur non trouvé" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Erreur interne du serveur" }, { status: 500 });
  }
}

// DELETE - Supprimer un utilisateur
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const admin = await isAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const currentUser = await getUser();
  if (currentUser?.id === id) {
    return NextResponse.json(
      { error: "Vous ne pouvez pas supprimer votre propre compte" },
      { status: 400 }
    );
  }

  const result = await getDb().execute({ sql: "DELETE FROM users WHERE id = ?", args: [id] });

  if (result.rowsAffected === 0) {
    return NextResponse.json({ error: "Utilisateur non trouvé" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
