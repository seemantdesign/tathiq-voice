import type { Metadata } from "next";
import { Anek_Latin, Mukta } from "next/font/google";
import { copy } from "@/copy/en";
import "@/ui/tokens.css";
import "@/ui/base.css";

const anekLatin = Anek_Latin({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-anek-latin",
});

const mukta = Mukta({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mukta",
});

export const metadata: Metadata = {
  title: copy.meta.title,
  description: copy.meta.description,
  // Only the live site is indexed. Previews stay out of search results.
  robots:
    process.env.VERCEL_ENV === "production"
      ? { index: true, follow: true }
      : { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anekLatin.variable} ${mukta.variable}`}>
      <body>{children}</body>
    </html>
  );
}
