import { NextRequest, NextResponse } from "next/server";
import { isAdmin, createInvite } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { z } from "zod";

const inviteSchema = z.object({
  email: z.string().email("Email invalide"),
  role: z.enum(["user", "admin"]).default("user"),
});

export async function POST(request: NextRequest) {
  const admin = await isAdmin();

  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const validated = inviteSchema.parse(body);

    const existing = await getDb().execute({
      sql: "SELECT id FROM users WHERE email = ?",
      args: [validated.email],
    });
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: "Un utilisateur avec cet email existe déjà" },
        { status: 400 }
      );
    }

    const token = await createInvite(validated.email, validated.role);
    const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/invite/${token}`;

    return NextResponse.json(
      {
        success: true,
        message: `Invitation créée pour ${validated.email}. Transmettez-lui ce lien (valable 7 jours) :`,
        inviteUrl,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Erreur interne du serveur" }, { status: 500 });
  }
}
