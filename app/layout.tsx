import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pedido Fácil | Tu comida favorita en minutos",
  description: "Elige tus platos favoritos, haz tu pedido y recíbelo donde quieras.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body>{children}</body></html>;
}
