"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ImageUpload } from "@/components/shared/image-upload";
import { DocumentImport } from "@/components/recipes/document-import";
import type { Category, Tag, Recipe, ExtractedRecipe } from "@/types";

interface Author {
  id: string;
  display_name: string | null;
  email: string;
}

interface RecipeFormProps {
  categories: Category[];
  tags: Tag[];
  authors?: Author[];
  recipe?: Recipe & { tags: Tag[] };
}

export function RecipeForm({ categories, tags: initialTags, authors, recipe }: RecipeFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tags, setTags] = useState<Tag[]>(initialTags);
  const [newTagName, setNewTagName] = useState("");
  const [addingTag, setAddingTag] = useState(false);

  const [formData, setFormData] = useState({
    title: recipe?.title || "",
    description: recipe?.description || "",
    ingredients: recipe?.ingredients || "",
    instructions: recipe?.instructions || "",
    prep_time: recipe?.prep_time?.toString() || "",
    cook_time: recipe?.cook_time?.toString() || "",
    servings: recipe?.servings?.toString() || "4",
    image_url: recipe?.image_url || "",
    category_id: recipe?.category_id || "",
    tag_ids: recipe?.tags.map((t) => t.id) || [],
    created_by: recipe?.created_by || "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const payload: Record<string, unknown> = {
      title: formData.title,
      description: formData.description || null,
      ingredients: formData.ingredients || null,
      instructions: formData.instructions || null,
      prep_time: formData.prep_time ? parseInt(formData.prep_time) : null,
      cook_time: formData.cook_time ? parseInt(formData.cook_time) : null,
      servings: parseInt(formData.servings) || 4,
      image_url: formData.image_url || null,
      category_id: formData.category_id,
      tag_ids: formData.tag_ids,
    };

    // Ajouter created_by uniquement lors de l'édition si modifié
    if (recipe && formData.created_by) {
      payload.created_by = formData.created_by;
    }

    try {
      const url = recipe ? `/api/recipes/${recipe.id}` : "/api/recipes";
      const method = recipe ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Une erreur est survenue");
      }

      const data = (await res.json()) as { data: { id: string } };

      toast.success(recipe ? "Recette mise à jour" : "Recette créée", {
        description: `"${formData.title}" a été ${recipe ? "mise à jour" : "créée"} avec succès.`,
      });

      router.push(`/recipes/${data.data.id}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Une erreur est survenue";
      setError(message);
      toast.error("Erreur", { description: message });
    } finally {
      setLoading(false);
    }
  };

  const toggleTag = (tagId: string) => {
    setFormData((prev) => ({
      ...prev,
      tag_ids: prev.tag_ids.includes(tagId)
        ? prev.tag_ids.filter((id) => id !== tagId)
        : [...prev.tag_ids, tagId],
    }));
  };

  const handleDocumentImport = (data: ExtractedRecipe) => {
    setFormData((prev) => ({
      ...prev,
      title: data.title || prev.title,
      description: data.description || prev.description,
      ingredients: data.ingredients || prev.ingredients,
      instructions: data.instructions || prev.instructions,
      prep_time: data.prep_time?.toString() || prev.prep_time,
      cook_time: data.cook_time?.toString() || prev.cook_time,
      servings: data.servings?.toString() || prev.servings,
    }));
    toast.success("Document importé", {
      description: "Les champs ont été préremplis avec les données extraites.",
    });
  };

  const handleAddTag = async () => {
    const trimmedName = newTagName.trim();
    if (!trimmedName) return;

    // Vérifier si le tag existe déjà
    const existingTag = tags.find(
      (t) => t.name.toLowerCase() === trimmedName.toLowerCase()
    );
    if (existingTag) {
      toast.error("Ce tag existe déjà");
      return;
    }

    setAddingTag(true);
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmedName }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Erreur lors de la création du tag");
      }

      const { data: newTag } = (await res.json()) as { data: Tag };
      setTags((prev) => [...prev, newTag].sort((a, b) => a.name.localeCompare(b.name)));
      setFormData((prev) => ({ ...prev, tag_ids: [...prev.tag_ids, newTag.id] }));
      setNewTagName("");
      toast.success("Tag créé", { description: `"${trimmedName}" a été ajouté` });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur";
      toast.error("Erreur", { description: message });
    } finally {
      setAddingTag(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {!recipe && (
        <DocumentImport onImport={handleDocumentImport} disabled={loading} />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Informations générales</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Titre *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, title: e.target.value }))
              }
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category">Catégorie *</Label>
            <Select
              value={formData.category_id}
              onValueChange={(value) =>
                setFormData((prev) => ({ ...prev, category_id: value }))
              }
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner une catégorie" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {authors && authors.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="author">Auteur</Label>
              <Select
                value={formData.created_by}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, created_by: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sélectionner un auteur" />
                </SelectTrigger>
                <SelectContent>
                  {authors.map((author) => (
                    <SelectItem key={author.id} value={author.id}>
                      {author.display_name || author.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Image de la recette</Label>
            <ImageUpload
              value={formData.image_url || null}
              onChange={(url) =>
                setFormData((prev) => ({ ...prev, image_url: url || "" }))
              }
              disabled={loading}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Temps et portions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="prep_time">Temps de préparation (min)</Label>
            <Input
              id="prep_time"
              type="number"
              min="0"
              value={formData.prep_time}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, prep_time: e.target.value }))
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cook_time">Temps de cuisson (min)</Label>
            <Input
              id="cook_time"
              type="number"
              min="0"
              value={formData.cook_time}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, cook_time: e.target.value }))
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="servings">Portions</Label>
            <Input
              id="servings"
              type="number"
              min="1"
              value={formData.servings}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, servings: e.target.value }))
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ingrédients et instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ingredients">Ingrédients</Label>
            <Textarea
              id="ingredients"
              value={formData.ingredients}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, ingredients: e.target.value }))
              }
              rows={6}
              placeholder="Un ingrédient par ligne..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="instructions">Instructions</Label>
            <Textarea
              id="instructions"
              value={formData.instructions}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  instructions: e.target.value,
                }))
              }
              rows={8}
              placeholder="Les étapes de préparation..."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tags</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            {tags.map((tag) => (
              <div
                key={tag.id}
                className="flex items-center space-x-2 p-2 -m-2 rounded-lg active:bg-muted/50 touch-manipulation"
              >
                <Checkbox
                  id={`tag-${tag.id}`}
                  checked={formData.tag_ids.includes(tag.id)}
                  onCheckedChange={() => toggleTag(tag.id)}
                  className="h-5 w-5"
                />
                <Label htmlFor={`tag-${tag.id}`} className="cursor-pointer text-base">
                  {tag.name}
                </Label>
              </div>
            ))}
          </div>
          <div className="flex gap-2 items-end pt-4 border-t">
            <div className="flex-1 space-y-2">
              <Label htmlFor="newTag">Ajouter un nouveau tag</Label>
              <Input
                id="newTag"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="Nom du tag..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={handleAddTag}
              disabled={addingTag || !newTagName.trim()}
            >
              <Plus className="h-4 w-4 mr-2" />
              {addingTag ? "Ajout..." : "Ajouter"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          className="w-full sm:w-auto h-12 sm:h-10"
        >
          Annuler
        </Button>
        <Button type="submit" disabled={loading} className="w-full sm:w-auto h-12 sm:h-10">
          {loading
            ? "Enregistrement..."
            : recipe
            ? "Mettre à jour"
            : "Créer la recette"}
        </Button>
      </div>
    </form>
  );
}
