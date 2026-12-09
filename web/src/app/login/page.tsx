"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button, Card, ErrorNote, PageHeader, inputCls } from "@/components/ui";

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/predict";
  return raw;
}

function LoginForm() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = safeNext(params.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(nextPath);
  }, [loading, user, nextPath, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await login(email, password);
      router.replace(nextPath);
    } catch (x) {
      setErr(x instanceof TypeError ? "API tidak terjangkau. Coba lagi beberapa detik lagi." : (x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Email</span>
          <input
            className={inputCls}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@contoh.com"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Kata sandi</span>
          <input
            className={inputCls}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {err && <ErrorNote>{err}</ErrorNote>}
        <div className="flex items-center justify-between gap-3">
          <Button type="submit" disabled={busy}>{busy ? "Memproses..." : "Masuk"}</Button>
          <span className="text-xs text-muted">
            Belum punya akun?{" "}
            <Link href="/register" className="font-medium text-text underline">Daftar</Link>
          </span>
        </div>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <>
      <PageHeader title="Masuk" note="Masuk dengan email dan kata sandi untuk mengakses prediksi dan riwayat." />
      <Suspense fallback={<p className="text-sm text-muted">Memuat...</p>}>
        <LoginForm />
      </Suspense>
    </>
  );
}
