"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Button, Card, ErrorNote, PageHeader, inputCls } from "@/components/ui";

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace("/predict");
  }, [loading, user, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setErr("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await register(email, password);
      router.replace("/predict");
    } catch (x) {
      setErr(x instanceof TypeError ? "API tidak terjangkau. Coba lagi beberapa detik lagi." : (x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Daftar" note="Buat akun baru untuk menyimpan dan melihat riwayat prediksi Anda." />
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
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span className="mt-1 block text-xs text-muted">Minimal 8 karakter.</span>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs text-muted">Konfirmasi kata sandi</span>
            <input
              className={inputCls}
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={72}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          {err && <ErrorNote>{err}</ErrorNote>}
          <div className="flex items-center justify-between gap-3">
            <Button type="submit" disabled={busy}>{busy ? "Mendaftar..." : "Daftar"}</Button>
            <span className="text-xs text-muted">
              Sudah punya akun?{" "}
              <Link href="/login" className="font-medium text-text underline">Masuk</Link>
            </span>
          </div>
        </form>
      </Card>
    </>
  );
}
