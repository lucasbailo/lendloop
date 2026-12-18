import type { Metadata } from "next";
import { SignUp } from "@clerk/nextjs";
import { AuthCard } from "@/components/auth-card";

export const metadata: Metadata = { title: "Sign up · LendLoop" };

export default function SignUpPage() {
  return (
    <AuthCard>
      <SignUp />
    </AuthCard>
  );
}
