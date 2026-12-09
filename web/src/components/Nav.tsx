"use client";
import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";

const items = [
  { href: "/", label: "Ringkasan" },
  { href: "/predict", label: "Prediksi" },
  { href: "/batch", label: "Batch" },
  { href: "/models", label: "Model" },
  { href: "/insights", label: "Data" },
  { href: "/history", label: "Riwayat" },
];

export function Nav() {
  const path = usePathname();
  const { user, loading, logout } = useAuth();
  const link = (href: string, label: string, side: boolean) => {
    const active = href === "/" ? path === "/" : path.startsWith(href);
    return (
      <Link key={href} href={href} className={clsx("rounded-md px-2.5 py-1.5 text-sm", side && "block", active ? "bg-soft font-medium text-text" : "text-muted hover:bg-soft/60 hover:text-text")}>{label}</Link>
    );
  };
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-border bg-surface px-3 py-5 lg:flex">
        <Link href="/" className="mb-6 px-2.5 text-sm font-semibold">Bank Marketing</Link>
        <nav className="flex flex-col gap-0.5" aria-label="Navigasi utama">{items.map((i) => link(i.href, i.label, true))}</nav>
        <div className="mt-auto border-t border-border pt-3">
          {loading ? null : user ? (
            <div className="space-y-1.5 px-2.5">
              <div className="truncate text-xs text-muted" title={user.email}>{user.email}</div>
              <button type="button" onClick={logout} className="cursor-pointer text-xs font-medium text-text hover:underline">
                Keluar
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              {link("/login", "Masuk", true)}
              {link("/register", "Daftar", true)}
            </div>
          )}
        </div>
      </aside>
      <header className="border-b border-border bg-surface lg:hidden">
        <div className="flex items-center justify-between gap-2 px-4 pt-3">
          <Link href="/" className="text-sm font-semibold">Bank Marketing</Link>
          {loading ? null : user ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="max-w-[160px] truncate text-muted">{user.email}</span>
              <button type="button" onClick={logout} className="cursor-pointer font-medium text-text hover:underline">Keluar</button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <Link href="/login" className="text-muted hover:text-text">Masuk</Link>
              <Link href="/register" className="font-medium text-text hover:underline">Daftar</Link>
            </div>
          )}
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 py-2" aria-label="Navigasi utama">{items.map((i) => link(i.href, i.label, false))}</nav>
      </header>
    </>
  );
}
