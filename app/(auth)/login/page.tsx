import { redirect } from "next/navigation";
import { getUser } from "@/lib/db/auth";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage() {
  const user = await getUser();

  // Gate d'auth : remplace proxy.ts, cassé sous le runtime Workers (voir tasks/plan.md, phase CF-0/1).
  if (user) {
    redirect("/recipes");
  }

  return <LoginForm />;
}
