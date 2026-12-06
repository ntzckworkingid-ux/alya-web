# Update: 4 mesin keamanan ditulis ulang ke TypeScript

**Masalah:** deploy Vercel gagal (ukuran 338 MB) karena `api/` berisi Python, Ruby, Go, dan Rust.

**Solusi:** keempat endpoint dipindah ke TypeScript (route Next.js). **URL tidak berubah.**

| Endpoint | File baru | Pengganti |
|---|---|---|
| `/api/sec_py` | `app/api/sec_py/route.ts` | `sec_py.py` |
| `/api/sec_go` | `app/api/sec_go/route.ts` | `sec_go.go` |
| `/api/sec_rb` | `app/api/sec_rb/route.ts` | `sec_rb.rb` |
| `/api/sec_rust` | `app/api/sec_rust/route.ts` | `sec_rust.rs` |

Logika bersama ada di `lib/sec/core.ts` (anti-SSRF, deteksi XSS/SQLi/cmdi, HMAC-SHA256 waktu konstan,
rate limit, batas body 8 KB, cek Origin & Sec-Fetch-Site). Hanya memakai modul bawaan Node.

Perubahan lain:
- Folder `api/` dihapus; file asli + `go.mod`, `Cargo.toml`, `Gemfile` diarsipkan di `legacy-sec/` (tidak ikut deploy lewat `.vercelignore`).
- `vercel.json`: blok `functions` untuk file .py/.go/.rb/.rs dihapus (`maxDuration = 15` kini di tiap route).
- `package.json`: tambah devDependencies `typescript`, `@types/node`, `@types/react`; ada `tsconfig.json`.

Penguatan dibanding versi lama: SSRF kini juga memblok `100.64/10`, `192.0.0/24`, `198.18/15`, `240/4`,
`localhost.` (titik di belakang), IP bentuk desimal/hex (`2130706433`, `0x7f.1`), dan URL berisi spasi/backslash;
deteksi ancaman ikut memeriksa hasil decode URL (`%3Cscript%3E`); HMAC menolak signature non-hex tanpa error.

Catatan: rate limit tersimpan di memori per instance (sama seperti versi lama), dan cek URL tidak
me-resolve DNS (nama domain yang mengarah ke IP privat tidak terdeteksi).