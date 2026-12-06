import type { Metadata } from "next";
import "@fontsource-variable/montserrat";
import "@fontsource/playfair-display/500-italic.css";
import "@/app/globals.css";
import Analytics from "@/frontend/components/Analytics";

export const metadata: Metadata = {
  title: "Personalize | Agendas personalizadas",
  description:
    "Agendas personalizadas para transformar sua rotina em algo que tenha a sua identidade.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
