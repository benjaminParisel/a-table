import { redirect } from "next/navigation";
import { Navbar } from "@/components/layout/navbar";
import { BottomNav } from "@/components/layout/bottom-nav";
import { FavoritesProvider } from "@/components/recipes/favorites-provider";
import { UserPreferencesProvider } from "@/components/profile/user-preferences-provider";
import { getProfile } from "@/lib/db/auth";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();

  // Gate d'auth : remplace proxy.ts, cassé sous le runtime Workers (voir tasks/plan.md, phase CF-0/1).
  if (!profile) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar profile={profile} />
      <UserPreferencesProvider>
        <FavoritesProvider>
          <main className="container px-4 py-4 pb-24 md:px-6 md:py-6 md:pb-6">{children}</main>
        </FavoritesProvider>
      </UserPreferencesProvider>
      <BottomNav />
    </div>
  );
}
