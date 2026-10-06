import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/lib/roles";
import { getCurrentUser } from "@/lib/server/session";

export default async function Home() {
  const user = await getCurrentUser();
  redirect(user ? ROLE_HOME[user.role] : "/login");
}
