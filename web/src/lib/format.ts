export const pct = (v: number, d = 1) => `${(v * 100).toFixed(d).replace(".", ",")}%`;
export const num = (v: number, d = 3) => v.toFixed(d).replace(".", ",");
export const int = (v: number) => v.toLocaleString("id-ID");

export const FEATURE_LABELS: Record<string, string> = {
  age: "Umur",
  job: "Pekerjaan",
  marital: "Status pernikahan",
  education: "Pendidikan",
  default: "Kredit macet",
  housing: "Kredit rumah (KPR)",
  loan: "Pinjaman pribadi",
  contact: "Jenis kontak",
  month: "Bulan kontak",
  day_of_week: "Hari kontak",
  campaign: "Jumlah kontak kampanye ini",
  pdays: "Hari sejak kontak terakhir",
  previous: "Kontak kampanye sebelumnya",
  poutcome: "Hasil kampanye sebelumnya",
  "emp.var.rate": "Laju perubahan tenaga kerja",
  "cons.price.idx": "Indeks harga konsumen (IHK)",
  "cons.conf.idx": "Indeks kepercayaan konsumen (IKK)",
  euribor3m: "Euribor 3 bulan",
  "nr.employed": "Jumlah tenaga kerja",
};

export const FEATURE_DESCRIPTIONS: Record<string, string> = {
  age: "Usia nasabah dalam tahun. Umumnya nasabah dewasa 18–80 tahun (batas valid: 16–110).",
  job: "Jenis pekerjaan atau status aktivitas ekonomi nasabah saat ini.",
  marital: "Status pernikahan nasabah (kategori cerai mencakup janda/duda).",
  education: "Jenjang pendidikan terakhir yang ditempuh nasabah.",
  default: "Apakah nasabah memiliki riwayat kredit macet atau gagal bayar.",
  housing: "Apakah nasabah sedang memiliki kredit pemilikan rumah (KPR).",
  loan: "Apakah nasabah sedang memiliki pinjaman pribadi di bank.",
  contact: "Saluran komunikasi yang digunakan saat menghubungi nasabah.",
  month: "Bulan saat kontak terakhir dilakukan dalam setahun.",
  day_of_week: "Hari kerja saat kontak terakhir dilakukan.",
  campaign: "Total panggilan pada kampanye ini (termasuk panggilan terakhir), umumnya 1–10 kali (batas: 1–100).",
  pdays: "Jumlah hari sejak kontak terakhir pada kampanye sebelumnya. Isi 999 jika belum pernah dihubungi (batas: 0–999).",
  previous: "Jumlah kontak yang dilakukan sebelum kampanye ini dimulai, umumnya 0–5 kali; 0 berarti belum pernah dihubungi sebelumnya (batas: 0–50).",
  poutcome: "Hasil dari kampanye pemasaran sebelumnya terhadap nasabah ini.",
  "emp.var.rate": "Persentase perubahan tenaga kerja kuartalan (%). Negatif = menyusut, positif = tumbuh; umumnya -3,5 s.d. +1,5 (batas: -5 s.d. 5).",
  "cons.price.idx": "Indeks harga konsumen bulanan (basis 100) untuk mengukur tingkat inflasi, umumnya 92–95 (batas: 85–100).",
  "cons.conf.idx": "Indeks kepercayaan konsumen bulanan; bernilai negatif saat sentimen pesimis, umumnya -50 s.d. -25 (batas: -60 s.d. 0).",
  euribor3m: "Suku bunga acuan Euribor 3 bulan harian (%). Umumnya berkisar 0,5%–5% tergantung kondisi suku bunga (batas: 0–8).",
  "nr.employed": "Total tenaga kerja kuartalan dalam ribuan orang (mis. 5191 = 5,191 juta), umumnya 4.950–5.250 (batas: 4.500–5.500).",
};

export const NUMERIC_BOUNDS: Record<string, { min: number; max: number; step?: string }> = {
  age: { min: 16, max: 110, step: "1" },
  campaign: { min: 1, max: 100, step: "1" },
  pdays: { min: 0, max: 999, step: "1" },
  previous: { min: 0, max: 50, step: "1" },
  "emp.var.rate": { min: -5, max: 5, step: "any" },
  "cons.price.idx": { min: 85, max: 100, step: "any" },
  "cons.conf.idx": { min: -60, max: 0, step: "any" },
  euribor3m: { min: 0, max: 8, step: "any" },
  "nr.employed": { min: 4500, max: 5500, step: "any" },
};

const YES_NO_UNKNOWN: Record<string, string> = {
  no: "Tidak",
  yes: "Ya",
  unknown: "Tidak diketahui",
};

export const OPTION_LABELS: Record<string, Record<string, string>> = {
  job: {
    "admin.": "Staf administrasi",
    "blue-collar": "Pekerja lapangan / buruh",
    entrepreneur: "Wirausaha",
    housemaid: "Asisten rumah tangga",
    management: "Manajemen",
    retired: "Pensiunan",
    "self-employed": "Wiraswasta / mandiri",
    services: "Jasa / layanan",
    student: "Pelajar / mahasiswa",
    technician: "Teknisi",
    unemployed: "Tidak bekerja",
    unknown: "Tidak diketahui",
  },
  marital: {
    married: "Menikah",
    single: "Lajang",
    divorced: "Cerai / janda / duda",
    unknown: "Tidak diketahui",
  },
  education: {
    "basic.4y": "Dasar 4 tahun (SD)",
    "basic.6y": "Dasar 6 tahun",
    "basic.9y": "Dasar 9 tahun (SMP)",
    "high.school": "SMA / Sederajat",
    "professional.course": "Kursus kejuruan",
    "university.degree": "Sarjana / Universitas",
    illiterate: "Tidak bersekolah",
    unknown: "Tidak diketahui",
  },
  default: YES_NO_UNKNOWN,
  housing: YES_NO_UNKNOWN,
  loan: YES_NO_UNKNOWN,
  contact: {
    cellular: "Ponsel / seluler",
    telephone: "Telepon rumah / kabel",
  },
  month: {
    mar: "Maret",
    apr: "April",
    may: "Mei",
    jun: "Juni",
    jul: "Juli",
    aug: "Agustus",
    sep: "September",
    oct: "Oktober",
    nov: "November",
    dec: "Desember",
  },
  day_of_week: {
    mon: "Senin",
    tue: "Selasa",
    wed: "Rabu",
    thu: "Kamis",
    fri: "Jumat",
  },
  poutcome: {
    nonexistent: "Belum pernah ada",
    failure: "Gagal",
    success: "Berhasil",
  },
};

export const label = (f: string) => FEATURE_LABELS[f] ?? f;
export const description = (f: string) => FEATURE_DESCRIPTIONS[f] ?? "";
export const optionLabel = (f: string, v: string) => OPTION_LABELS[f]?.[v] ?? v;
export const valueLabel = (f: string, v: string | number) => {
  const s = String(v);
  if (f === "pdays" && s === "999") return "999 (belum pernah dihubungi)";
  return optionLabel(f, s);
};
