import { AuthForm } from "../AuthForm";

export const metadata = { title: "Create account", description: "Create a free JEE EDGE 100 account for notes, practice questions, mock tests and a study planner." };

export default function RegisterPage() {
  return <AuthForm mode="register" />;
}
