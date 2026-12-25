import { AuthForm } from "../AuthForm";

export const metadata = { title: "Student sign-in", description: "Sign in to JEE EDGE 100 to continue your JEE Main and Advanced preparation." };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
