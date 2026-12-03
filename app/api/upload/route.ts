import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db/auth";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { z } from "zod";

const MAX_SIZE = 5 * 1024 * 1024; // 5 Mo

// Upload d'image côté serveur, vers R2 (binding RECIPE_IMAGES). Servie
// ensuite via app/api/images/[...key] — même origine, pas de domaine externe
// à autoriser dans next.config.ts.
export async function POST(request: NextRequest) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Fichier manquant" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Le fichier doit être une image" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "L'image ne doit pas dépasser 5 Mo" }, { status: 400 });
  }

  const fileExt = file.name.split(".").pop();
  const key = `recipes/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

  const bucket = getCloudflareContext().env.RECIPE_IMAGES;
  await bucket.put(key, await file.arrayBuffer(), {
    httpMetadata: { contentType: file.type },
  });

  // Chemin relatif (pas d'URL absolue) : fonctionne sans config next/image
  // (remotePatterns) puisque c'est servi par notre propre app, et reste valable
  // quel que soit le domaine (dev, preview, prod).
  return NextResponse.json({ url: `/api/images/${key}` });
}

const deleteSchema = z.object({ url: z.string().min(1) });

export async function DELETE(request: NextRequest) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { url } = deleteSchema.parse(body);

    // Accepte un chemin relatif (/api/images/...) ou, pour compat avec d'anciennes
    // valeurs stockées en absolu, une URL complète.
    const pathname = url.startsWith("/") ? url : new URL(url).pathname;
    const key = pathname.replace(/^\/api\/images\//, "");
    if (key) {
      await getCloudflareContext().env.RECIPE_IMAGES.delete(key);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Erreur interne du serveur" }, { status: 500 });
  }
}
