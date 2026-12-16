"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin/pedidos", label: "Pedidos", viewer: true },
  { href: "/admin/usuarios", label: "Usuarios", viewer: false },
  { href: "/admin/productos", label: "Productos", viewer: false },
];

export default function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="topnav">
      {items.filter((i) => isAdmin || i.viewer).map((i) => (
        <Link key={i.href} href={i.href} className={pathname.startsWith(i.href) ? "active" : ""}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
