"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/admin/pedidos", label: "Pedidos" },
  { href: "/admin/usuarios", label: "Usuarios" },
  { href: "/admin/productos", label: "Productos" },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="topnav">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={pathname.startsWith(i.href) ? "active" : ""}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
