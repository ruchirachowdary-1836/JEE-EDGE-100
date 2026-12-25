import Link from "next/link";
import { Legal } from "../Legal";

export const metadata = { title: "Privacy Policy", description: "What JEE EDGE 100 stores about you, why, and who can see it." };

export default function Privacy() {
  return <Legal title="Privacy Policy" updated="26 December 2026" sections={[
    ["What we collect", <><p>When you create an account: your name, email, phone number and password. The password is stored only as a one-way hash, so nobody can read it.</p><p>If you add them: your class, school or coaching, city and state.</p><p>As you study: answers, marks, study plans, notes and highlights, flashcard reviews, focus sessions and the pages you studied. If you use the contact form, we keep your message.</p></>],
    ["Why we use it", <p>To run your account, show your progress, build your plan and marksheets, reply to you and fix problems. We do not sell your data or show advertising.</p>],
    ["Who can see it", <p>You, and the administrators of JEE EDGE, who can see your contact details, marks and study activity. The site and its database run on Render, our hosting provider.</p>],
    ["Cookies", <p>One essential cookie keeps you signed in. It lasts 30 days from your last visit, or until you close the browser if you turn off “Remember me”. Your browser also remembers display choices such as the colour theme. There are no advertising or tracking cookies.</p>],
    ["How long we keep it", <p>For as long as you have an account. When an administrator deletes your account, your details, marks and activity are deleted with it.</p>],
    ["Your choices", <p>You can change your details in Settings. To get a copy of your data or have your account deleted, use the <Link className="link" href="/contact">contact form</Link>. If you are under 18, please use JEE EDGE with the knowledge of a parent or guardian, who can also make these requests for you.</p>],
  ]} />;
}
