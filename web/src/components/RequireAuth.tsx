"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { Card } from "./ui";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      const next = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
    }
  }, [loading, user, pathname, router]);

  if (loading) {
    return <p className="text-sm text-muted">Memeriksa sesi...</p>;
  }

  if (!user) {
    return (
      <Card title="Perlu masuk">
        <p className="text-sm text-muted">
          Silakan{" "}
          <Link href={`/login?next=${encodeURIComponent(pathname || "/predict")}`} className="font-medium text-text underline">
            masuk
          </Link>{" "}
          terlebih dahulu untuk mengakses halaman ini.
        </p>
      </Card>
    );
  }

  return <>{children}</>;
}
