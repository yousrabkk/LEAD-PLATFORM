"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS: { href: string; label: string; roles: string[] }[] = [
  { href: "/admin", label: "Dashboard", roles: ["SUPER_ADMIN", "LC_ADMIN"] },
  { href: "/admin/crm", label: "Lead CRM", roles: ["SUPER_ADMIN", "LC_ADMIN"] },
  { href: "/admin/analytics", label: "Analytics", roles: ["SUPER_ADMIN", "LC_ADMIN"] },
  { href: "/admin/activations", label: "Offline calendar", roles: ["SUPER_ADMIN", "LC_ADMIN"] },
];

export default function AdminNav({ role }: { role: string }) {
  const path = usePathname();
  return (
    <nav className="ad-nav" aria-label="Admin">
      {ITEMS.filter((i) => i.roles.includes(role)).map((i) => {
        const on = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
        return <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined}>{i.label}</Link>;
      })}
    </nav>
  );
}
