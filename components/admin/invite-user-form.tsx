"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function InviteUserForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [isLoading, setIsLoading] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, role }),
      });

      const data = (await res.json()) as { error?: string; inviteUrl?: string };

      if (!res.ok) {
        throw new Error(data.error || "Erreur lors de la création de l'invitation");
      }

      setEmail("");
      setRole("user");
      setInviteUrl(data.inviteUrl ?? null);
      toast.success("Invitation créée", {
        description: "Transmettez le lien ci-dessous à la personne invitée.",
      });
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erreur";
      toast.error("Erreur", { description: message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 space-y-2">
          <Label htmlFor="invite-email">Email</Label>
          <Input
            id="invite-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="utilisateur@exemple.com"
            required
          />
        </div>
        <div className="sm:w-[150px] space-y-2">
          <Label htmlFor="invite-role">Rôle</Label>
          <Select value={role} onValueChange={(v: "user" | "admin") => setRole(v)}>
            <SelectTrigger id="invite-role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="user">Utilisateur</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" disabled={isLoading || !email.trim()}>
        <Send className="h-4 w-4 mr-2" />
        {isLoading ? "Création..." : "Créer l'invitation"}
      </Button>
      {inviteUrl && (
        <div className="flex gap-2">
          <Input readOnly value={inviteUrl} className="font-mono text-sm" />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              navigator.clipboard.writeText(inviteUrl);
              toast.success("Lien copié");
            }}
          >
            <Copy className="h-4 w-4" />
          </Button>
        </div>
      )}
    </form>
  );
}
