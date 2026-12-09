"use client";
import { useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { MeterBar } from "@/components/charts";
import { Button, Card, ErrorNote, PageHeader, inputCls } from "@/components/ui";
import { api } from "@/lib/api";
import { NUMERIC_BOUNDS, description, label, optionLabel, pct, valueLabel } from "@/lib/format";
import { meta } from "@/lib/meta";
import type { PredictResult } from "@/lib/types";

type Form = Record<string, string | number>;
const typical: Form = Object.fromEntries(meta.features.map((f) => [f.name, f.default]));
const empty: Form = Object.fromEntries(meta.features.map((f) => [f.name, ""]));

const GROUPS: { title: string; note: string; fields: string[] }[] = [
  { title: "Profil", note: "Informasi demografis dan latar belakang nasabah.", fields: ["age", "job", "marital", "education"] },
  { title: "Kredit", note: "Status kredit dan pinjaman nasabah saat ini.", fields: ["default", "housing", "loan"] },
  { title: "Kontak", note: "Riwayat dan waktu kontak pada kampanye pemasaran.", fields: ["contact", "month", "day_of_week", "campaign", "pdays", "previous", "poutcome"] },
  { title: "Ekonomi", note: "Indikator makroekonomi pada periode kontak (data historis UCI Bank Marketing).", fields: ["emp.var.rate", "cons.price.idx", "cons.conf.idx", "euribor3m", "nr.employed"] },
];

const EXAMPLES: { name: string; desc: string; values: Form }[] = [
  { name: "Nasabah umum", desc: "Profil tipikal dari data", values: typical },
  { name: "Prospek kuat", desc: "Mahasiswa, pernah berhasil dihubungi, suku bunga rendah", values: { ...typical, age: 29, job: "student", education: "university.degree", contact: "cellular", month: "mar", campaign: 1, pdays: 4, previous: 1, poutcome: "success", "emp.var.rate": -1.8, "cons.price.idx": 92.9, "cons.conf.idx": -46.2, euribor3m: 1.05, "nr.employed": 5099.1 } },
  { name: "Prospek lemah", desc: "Pekerja, kontak telepon, kontak ke-6, suku bunga tinggi", values: { ...typical, age: 45, job: "blue-collar", education: "basic.9y", contact: "telephone", month: "may", campaign: 6, "emp.var.rate": 1.4, euribor3m: 4.96, "nr.employed": 5228.1 } },
];

export default function PredictPage() {
  const [form, setForm] = useState<Form>(empty);
  const [res, setRes] = useState<PredictResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string | number) => setForm((f) => ({ ...f, [k]: v }));
  const spec = (n: string) => meta.features.find((f) => f.name === n)!;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { setRes(await api.predict(form)); }
    catch (x) { setErr(x instanceof TypeError ? "API tidak terjangkau. Coba lagi beberapa detik lagi." : (x as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <RequireAuth>
      <PageHeader title="Prediksi satu nasabah" />
      <div className="grid gap-4 lg:grid-cols-5">
        <form onSubmit={submit} className="space-y-4 lg:col-span-3">
          {GROUPS.map((g) => (
            <Card key={g.title} title={g.title}>
              <p className="mb-3 text-xs text-muted">{g.note}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {g.fields.map((n) => {
                  const f = spec(n);
                  const bounds = NUMERIC_BOUNDS[n];
                  const desc = description(n);
                  return (
                    <label key={n} className="block">
                      <span className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-medium text-text">{label(n)}</span>
                        <code className="font-mono text-[11px] text-muted">{n}</code>
                      </span>
                      {f.type === "categorical" ? (
                        <select className={inputCls} required value={String(form[n])} onChange={(e) => set(n, e.target.value)}>
                          <option value="" disabled>Pilih</option>
                          {f.options.map((o) => <option key={o} value={o}>{optionLabel(n, o)}</option>)}
                        </select>
                      ) : (
                        <input
                          className={inputCls}
                          type="number"
                          min={bounds?.min}
                          max={bounds?.max}
                          step={bounds?.step ?? "any"}
                          value={form[n]}
                          required
                          onChange={(e) => set(n, e.target.value === "" ? "" : Number(e.target.value))}
                        />
                      )}
                      {desc && <span className="mt-1 block text-xs leading-relaxed text-muted">{desc}</span>}
                      {n === "pdays" && (
                        <button
                          type="button"
                          onClick={() => set("pdays", 999)}
                          className="mt-1 cursor-pointer text-xs font-medium text-text underline hover:opacity-80"
                        >
                          Isi 999 (belum pernah dihubungi)
                        </button>
                      )}
                    </label>
                  );
                })}
              </div>
            </Card>
          ))}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? "Menghitung..." : "Hitung"}</Button>
            <Button type="button" variant="ghost" onClick={() => { setForm(empty); setRes(null); setErr(null); }}>Kosongkan</Button>
          </div>
          {err && <ErrorNote>{err}</ErrorNote>}
        </form>

        <div className="lg:col-span-2">
          <div className="sticky top-4 space-y-4">
            <Card title="Coba contoh">
              <ul className="space-y-2">
                {EXAMPLES.map((x) => (
                  <li key={x.name}>
                    <button type="button" onClick={() => { setForm({ ...x.values }); setRes(null); setErr(null); }}
                      className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5 text-left transition hover:border-text hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text active:bg-border/60">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium">{x.name}</span>
                        <span className="block text-xs text-muted">{x.desc}</span>
                      </span>
                      <span aria-hidden className="shrink-0 text-xs text-muted transition group-hover:translate-x-0.5 group-hover:text-text">Isi →</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Hasil">
              {!res ? <p className="text-sm text-muted">Belum ada hasil.</p> : (
                <div>
                  <div className="num text-4xl font-semibold tracking-tight">{pct(res.probability)}</div>
                  <div className="mb-3 mt-3"><MeterBar value={res.probability} /></div>
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex justify-between"><dt className="text-muted">Peringkat skor</dt><dd className="num">{res.top_percent.toFixed(0)}% teratas</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">Keputusan</dt><dd>{res.predicted_yes ? "Telepon" : "Lewati"}</dd></div>
                    <div className="flex justify-between"><dt className="text-muted">Batas ({meta.operating_point.default_top_k}% teratas)</dt><dd className="num">≥ {pct(res.threshold)}</dd></div>
                  </dl>
                </div>
              )}
            </Card>
            {res && res.factors.length > 0 && (
              <Card title="Faktor pengaruh">
                <ul className="space-y-1.5 text-sm">
                  {res.factors.map((f) => (
                    <li key={f.feature} className="flex justify-between gap-3">
                      <span className="min-w-0 truncate">
                        {label(f.feature)} <code className="font-mono text-[11px] text-muted">({f.feature})</code>{" "}
                        <span className="text-muted">— {valueLabel(f.feature, f.value)}</span>
                      </span>
                      <span className="num shrink-0">{f.effect >= 0 ? "+" : "-"}{Math.abs(f.effect * 100).toFixed(1).replace(".", ",")}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-muted">Selisih poin probabilitas terhadap nasabah acuan.</p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </RequireAuth>
  );
}
