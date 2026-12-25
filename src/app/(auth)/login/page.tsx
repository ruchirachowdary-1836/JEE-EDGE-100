import { AuthForm } from "../AuthForm";

export const metadata = { title: "Student sign-in" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
