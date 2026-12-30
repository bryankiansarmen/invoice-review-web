import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Invoice review", template: "%s, invoice review" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          <Link href="/">Invoice review</Link>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
