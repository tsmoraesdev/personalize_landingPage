import type { Metadata } from "next";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/fraunces/opsz-italic.css";
import "@fontsource-variable/outfit";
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
