/** Plain text in which web addresses can be tapped. Everything else stays text, so nothing typed here can run as code. */
export function LinkedText({ text }: { text: string }) {
  return <>{text.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]'’”])/g).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="link break-all">{part}</a> : part))}</>;
}
