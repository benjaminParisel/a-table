import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { acceptInvite, signIn } from "@/lib/turso/auth";

const acceptSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { token, password } = acceptSchema.parse(body);

    const { email } = await acceptInvite(token, password);
    await signIn(email, password);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Erreur interne du serveur";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
