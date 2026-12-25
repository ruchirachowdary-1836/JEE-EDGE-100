import { AuthForm } from "../../AuthForm";

export const metadata = { title: "Admin sign-in", robots: { index: false } };

export default function AdminLoginPage() {
  return <AuthForm mode="login" as="ADMIN" />;
}
