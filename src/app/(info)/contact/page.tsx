import { getCurrentUser } from "@/lib/auth";
import { ContactForm } from "./ContactForm";

export const metadata = { title: "Contact", description: "Send a message to the JEE EDGE 100 team." };

export default async function ContactPage() {
  const user = await getCurrentUser();
  return (
    <>
      <h1 className="font-display text-4xl font-bold tracking-tight">Contact</h1>
      <p className="muted mb-8 mt-3">Found a mistake in the content, stuck with your account, or want something added? Write to us.</p>
      <ContactForm name={user?.name ?? ""} email={user?.email ?? ""} />
    </>
  );
}
