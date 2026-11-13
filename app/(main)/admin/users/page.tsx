import { redirect } from "next/navigation";
import { isAdmin, getUser } from "@/lib/turso/auth";
import { getDb } from "@/lib/turso/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InviteUserForm } from "@/components/admin/invite-user-form";
import { UserRoleSelect } from "@/components/admin/user-role-select";
import { DeleteUserButton } from "@/components/admin/delete-user-button";
import type { Profile } from "@/types";

export default async function AdminUsersPage() {
  const admin = await isAdmin();

  if (!admin) {
    redirect("/recipes");
  }

  const currentUser = await getUser();

  const { rows } = await getDb().execute(
    `SELECT id, email, display_name, role, show_images, created_at, updated_at
     FROM users ORDER BY created_at DESC`
  );
  const users = rows as unknown as Profile[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Utilisateurs</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Inviter un utilisateur</CardTitle>
          <CardDescription>
            Créez un lien d&apos;invitation à usage unique et transmettez-le vous-même à la personne.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InviteUserForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Liste des utilisateurs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {users?.map((user) => {
              const isCurrentUser = user.id === currentUser?.id;
              return (
                <div
                  key={user.id}
                  className="flex items-center justify-between py-4 gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate">
                      {user.display_name || user.email}
                      {isCurrentUser && (
                        <span className="text-xs text-muted-foreground ml-2">(vous)</span>
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserRoleSelect
                      userId={user.id}
                      currentRole={user.role || "user"}
                      isCurrentUser={isCurrentUser}
                    />
                    <DeleteUserButton
                      userId={user.id}
                      userEmail={user.email}
                      userName={user.display_name}
                      isCurrentUser={isCurrentUser}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
