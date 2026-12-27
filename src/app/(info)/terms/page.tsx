import Link from "next/link";
import { Legal } from "../Legal";

export const metadata = { title: "Terms and Conditions", description: "The rules for using JEE EDGE 100." };

export default function Terms() {
  return <Legal title="Terms and Conditions" updated="26 December 2026" sections={[
    ["Using JEE EDGE", <p>JEE EDGE 100 is a study aid for personal use. Give accurate details when you register, keep your password private and use one account per person.</p>],
    ["What it is not", <p>JEE EDGE is independent. It is not run by or connected with the National Testing Agency, the IITs or any exam authority. Practice marks and marksheets are not official results. The percentile and rank on a marksheet are estimates and may differ from what NTA gives you. Check exam dates, syllabus and rules on the official websites.</p>],
    ["Content", <p>We work to keep notes, questions and solutions correct, but mistakes are possible. Please <Link className="link" href="/contact">report any you find</Link>. The study content is for your own preparation: do not copy it in bulk, resell it or republish it.</p>],
    ["Fair use", <p>Do not try to reach other people&apos;s accounts, disrupt the site or collect its content automatically. We may suspend accounts that do.</p>],
    ["Availability", <p>The site is provided as it is. It may change, and it may sometimes be unavailable. We cannot promise any particular exam result.</p>],
    ["Changes", <p>If these terms change, the new version appears on this page with a new date.</p>],
  ]} />;
}
