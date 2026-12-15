"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toAuthEmail } from "@/lib/utils";

export async function login(formData: FormData) {
  const supabase = await createClient();

  const identifier = (formData.get("identifier") as string) ?? "";
  const password = formData.get("password") as string;
  const email = toAuthEmail(identifier);

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent("Username/email atau password salah")}`);
  }

  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
