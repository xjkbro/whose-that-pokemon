import type { Metadata, Viewport } from "next";
import { Fredoka, Lilita_One } from "next/font/google";
import { Backdrop } from "@/components/art";
import "./globals.css";

const lilita = Lilita_One({ variable: "--font-lilita", weight: "400", subsets: ["latin"] });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Who's That Pokémon?",
  description: "Guess the Pokémon from its silhouette. A learning game for kids.",
  appleWebApp: { capable: true, title: "Who's That?", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#ef4a23",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${lilita.variable} ${fredoka.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Backdrop />
        {children}
      </body>
    </html>
  );
}
