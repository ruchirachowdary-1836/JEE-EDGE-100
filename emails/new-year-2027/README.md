# New Year email, December 2026

- **Subject:** `A Little Pre-New Year Surprise for You 🎁 | JEE EDGE 100`
- **From name:** `Team JEE EDGE 100`
- `email.html` is the email and `email.txt` is its plain-text version. Send both together.
- `preview.html` is only for looking at on this computer, with a sample name. Do not send it.
- The pictures and the letter are in `public/new-year/`. **Deploy the site first**, or they will be missing from the email.

## Each student's name

The email and the letter both greet the student by name: "Dear Ananya,". If a name is missing, both say "Dear student,". The student list needs a first-name column.

The files use Brevo's format. For another service, replace both forms everywhere in `email.html` and `email.txt`:

| | Greeting | In the letter link, after `#to=` |
|---|---|---|
| Brevo (as supplied) | `{{ contact.FIRSTNAME \| default:"student" }}` | `{{ contact.FIRSTNAME }}` |
| Mailchimp | `*\|IF:FNAME\|**\|FNAME\|**\|ELSE:\|*student*\|END:IF\|*` | `*\|URL:FNAME\|*` |

In the table a backslash before `|` is only there for the table; leave it out when you paste. The email must go through a service that fills in names: sent by hand, students would see the raw code. Always send yourself a test first and open the letter from it. The small moving picture says "A letter for you", because one picture is shared by everyone.

## Keeping it out of spam

Nobody can guarantee the inbox: each mail service decides for itself, mostly from who is sending. In order of effect:

1. **Send from your own domain through an email service** (Brevo, Mailchimp, Resend and so on). An `onrender.com` address can't be used, and sending in bulk from a `@gmail.com` address through such a service usually fails its checks.
2. **Switch on SPF, DKIM and DMARC.** The service gives you the DNS records to add at your domain provider. Wait until it shows the domain as verified.
3. **Send only to students who have an account or asked for email.** Never use a bought or collected list. Remove addresses that bounce.
4. **Honour every opt-out.** The footer asks students to reply "stop", so the reply address must be read. If your service adds an unsubscribe link, use that in the footer instead, with one-click unsubscribe (`List-Unsubscribe`) on.
5. **Start small.** From a new domain, send to 20 to 50 students who know you, then larger groups over a few days. Don't send to everyone at once.
6. **Test first.** Send it to the address shown at mail-tester.com, fix what it reports, then send it to your own Gmail and Outlook accounts.

The email itself already has a plain-text version, real text instead of one big picture, full `https` links with no shorteners, no attachments and no sales wording.

## Sending from Gmail

`send.py` sends from the Gmail address in `sender.txt`, one email per student with their name, and remembers who has had it. Instructions are at the top of the file. Add the address of anyone who replies "stop" to `stop.txt`, one per line. This suits a few hundred students at most; for more, use an email service with your own domain.
