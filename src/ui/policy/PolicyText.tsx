// Splits on **bold**, [link](/path) and tathiq.com addresses, keeping each in the result.
const PARTS = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|[a-z]+@tathiq\.com)/;
const LINK = /^\[([^\]]+)\]\(([^)]+)\)$/;
const EMAIL = /^[a-z]+@tathiq\.com$/;

export function PolicyText({ text }: { text: string }) {
  return text.split(PARTS).map((part, index) => {
    if (part.startsWith("**")) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    const link = part.match(LINK);
    if (link) {
      return (
        <a key={index} href={link[2]}>
          {link[1]}
        </a>
      );
    }
    if (EMAIL.test(part)) {
      return (
        <a key={index} href={`mailto:${part}`}>
          {part}
        </a>
      );
    }
    return part;
  });
}
