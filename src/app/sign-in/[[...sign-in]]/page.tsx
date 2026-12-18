import type { Metadata } from "next";
import { SignIn } from "@clerk/nextjs";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Sign in · LendLoop" };

export default function SignInPage() {
  return (
    <AuthCard>
      <SignIn />
    </AuthCard>
  );
}
