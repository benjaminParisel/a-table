import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/db/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { z } from "zod";

const MAX_SIZE = 5 * 1024 * 1024; // 5 Mo
const BUCKET = "recipe-images";

// Upload d'image côté serveur, avec la service role key : évite de dépendre
// d'une session Supabase côté navigateur (l'auth de l'app ne repose plus du
// tout sur Supabase, cf. tasks/todo.md).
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
  const filePath = `recipes/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

  const supabase = createAdminClient();
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, file, { cacheControl: "3600", upsert: false });

  if (uploadError) {
    return NextResponse.json({ error: "Erreur lors de l'upload de l'image" }, { status: 500 });
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(filePath);
  return NextResponse.json({ url: data.publicUrl });
}

const deleteSchema = z.object({ url: z.string().url() });

export async function DELETE(request: NextRequest) {
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { url } = deleteSchema.parse(body);

    const pathParts = new URL(url).pathname.split("/");
    const bucketIndex = pathParts.indexOf(BUCKET);
    if (bucketIndex === -1) {
      return NextResponse.json({ success: true });
    }
    const filePath = pathParts.slice(bucketIndex + 1).join("/");

    const supabase = createAdminClient();
    await supabase.storage.from(BUCKET).remove([filePath]);

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 });
    }
    return NextResponse.json({ error: "Erreur interne du serveur" }, { status: 500 });
  }
}
