"""Sends the New Year email from Gmail, one message per student, with their name.

    python send.py                    checks students.csv and shows what would be sent; sends nothing
    python send.py --test you@x.com   sends one test email
    python send.py --send             sends to everyone in students.csv who has not had it yet

students.csv needs a header row with name,email. It is ignored by git: never commit it.
sender.txt holds the Gmail address to send from, and is ignored too.
Gmail needs an app password (Google Account > Security > 2-Step Verification > App passwords).
You type it when asked. It is not shown or saved.
"""
import argparse, csv, getpass, html, re, smtplib, sys, time
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from pathlib import Path
from urllib.parse import quote

HERE = Path(__file__).resolve().parent
SENDER = (HERE / "sender.txt").read_text("utf-8").strip() if (HERE / "sender.txt").exists() else sys.exit("Put the Gmail address to send from in sender.txt")
SUBJECT = "A Little Pre-New Year Surprise for You 🎁 | JEE EDGE 100"
GREETING, LINK = '{{ contact.FIRSTNAME | default:"student" }}', "{{ contact.FIRSTNAME }}"
DAILY_LIMIT = 400  # Gmail allows 500 a day; this leaves room for ordinary mail
SENT, STOP = HERE / "sent.log", HERE / "stop.txt"


def lines(path):
    return {l.strip().lower() for l in path.read_text("utf-8").splitlines() if l.strip()} if path.exists() else set()


def students():
    path = HERE / "students.csv"
    if not path.exists():
        sys.exit(f"Add the student list first: {path} (header row: name,email)")
    people, problems, seen = [], [], set()
    with path.open(encoding="utf-8-sig", newline="") as f:
        for n, row in enumerate(csv.DictReader(f), 2):
            row = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items() if isinstance(v, (str, type(None)))}
            name = " ".join((row.get("name") or row.get("firstname") or row.get("first name") or "").split())
            email = row.get("email", "").lower()
            if not re.fullmatch(r"[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+", email): problems.append(f"line {n}: not an email address: {email or '(empty)'}")
            elif email in seen: problems.append(f"line {n}: repeated: {email}")
            else: seen.add(email); people.append((name, email))
    return people, problems


def message(name, email):
    msg = EmailMessage()
    msg["Subject"], msg["From"], msg["To"] = SUBJECT, formataddr(("Team JEE EDGE 100", SENDER)), email
    msg["Date"], msg["Message-ID"] = formatdate(localtime=True), make_msgid(domain="gmail.com")
    msg["List-Unsubscribe"] = f"<mailto:{SENDER}?subject=stop>"
    def fill(file, safe): return (HERE / file).read_text("utf-8").replace(GREETING, safe(name or "student")).replace(LINK, quote(name))
    msg.set_content(fill("email.txt", str))
    msg.add_alternative(fill("email.html", html.escape), subtype="html")
    return msg


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--test", metavar="EMAIL"); ap.add_argument("--name", default="Ananya"); ap.add_argument("--send", action="store_true")
    a = ap.parse_args()
    if a.test: todo = [(a.name, a.test)]
    else:
        people, problems = students(); skip = lines(SENT) | lines(STOP)
        todo = [p for p in people if p[1] not in skip]
        for p in problems: print("Skipped,", p)
        print(f"{len(people)} valid students, {len(people) - len(todo)} already sent or opted out, {len(todo)} to send.")
        for name, email in todo: print(f"  Dear {name or 'student'},  ->  {email}")
        if len(todo) > DAILY_LIMIT: todo = todo[:DAILY_LIMIT]; print(f"Only the first {DAILY_LIMIT} go today. Run it again tomorrow for the rest.")
        if not a.send or not todo: return print("Nothing was sent.")
        if input(f"Type SEND to email these {len(todo)} students: ").strip() != "SEND": return print("Nothing was sent.")
    while True:
        password = re.sub(r"[^a-z]", "", getpass.getpass(f"App password for {SENDER} (hidden as you type): ").lower())
        if len(password) == 16: break
        print(f"That had {len(password)} letters, but an app password has exactly 16. Try again, or press Ctrl+C to stop.")
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=60) as gmail:
        try: gmail.login(SENDER, password)
        except smtplib.SMTPAuthenticationError: sys.exit("Gmail refused the login. Use a 16-letter app password, not the normal password.")
        for i, (name, email) in enumerate(todo, 1):
            try: gmail.send_message(message(name, email))
            except smtplib.SMTPRecipientsRefused: print(f"Refused by Gmail: {email}"); continue
            if not a.test:
                with SENT.open("a", encoding="utf-8") as f: f.write(email + "\n")
            print(f"{i}/{len(todo)} sent to {email}", flush=True)
            if i < len(todo): time.sleep(8)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8"); main()
