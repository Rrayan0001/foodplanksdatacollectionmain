import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";

export default async function Home() {
  let user;
  try {
    user = await requireUser();
  } catch {
    redirect("/login");
  }
  // redirect() must be outside try — it throws internally and would be caught above.
  redirect(user.role === "admin" ? "/dashboard" : "/entry");
}
