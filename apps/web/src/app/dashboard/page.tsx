import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Workspace } from "@/components/workspace";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const claims = data.claims as { email?: string; user_metadata?: { full_name?: string; name?: string } };
  const userName = claims.user_metadata?.full_name || claims.user_metadata?.name || claims.email || "Developer";
  return <Workspace userName={userName} />;
}
