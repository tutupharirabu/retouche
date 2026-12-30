# Tiksara: Agent Rules

Aturan yang mengikat semua agent di repo ini, melengkapi `AGENTS.md` dan `.agents/steering/**`. Kalau bertentangan, ikuti `engineering-rules.md` §Rule precedence.

| File | Kapan dibaca |
| --- | --- |
| `engineering-rules.md` | Setiap task |
| `design-rules.md` | Menyentuh UI overlay, gerak, atau teks UI |
| `security-rules.md` | Menyentuh dev route, guard, pairing, file sumber, editor, key, atau agent |

`description` dan `globs` di frontmatter membuat omp menampilkan aturan ini otomatis. Agent lain menemukannya lewat `AGENTS.md`.

## Skills routing

Pilih satu skill yang paling khusus. Tabel ini titik awal, bukan daftar larangan.

| Tugas | Skill |
| --- | --- |
| Penyebab bug belum jelas | `investigate-first` |
| Perbaikan bug terarah | `surgical-patch` |
| Fitur baru | `lean-build` |
| Refactor tanpa mengubah perilaku | `safe-refactor` |
| Mengubah protokol, config, atau data tersimpan | `migration` |
| Validasi akhir | `verify-and-stop` |
| Review kode | `code-review-expert` |
| Audit UI/UX | `emil-ui-review`, `better-interface` |
| Warna, kontras, token | `emil-color`, `better-colors` |
| Tipografi | `emil-typography`, `better-typography` |
| Gerak | `emil-animate`, `emil-animations` |
| Seret, putar, dan gestur | `emil-gestures`, `emil-interaction-details` |
| Tampilan di HP | `emil-mobile-native` |
| Form dan input | `emil-forms-and-inputs` |
| Teks UI | `better-writing` |
| Mencatat koreksi desain dari user | `emil-learn-taste` |
| Memperbarui `DESIGN.md` | `emil-design-system-docs` |
| Performa | `emil-performance`, `web-perf` |

## Agents routing

| Agent               | Kapan dipakai                                   |
| ------------------- | ----------------------------------------------- |
| `scout`             | Lokasi kode belum diketahui                     |
| `ui-ux-expert`      | Desain, implementasi, dan review UI overlay     |
| `task`              | Implementasi multi-langkah                      |
| `sonic`             | Perubahan mekanis dengan hasil yang sudah pasti |
| `reviewer`          | Review perubahan sebelum commit                 |
| `security-reviewer` | Audit guard, dev route, atau penanganan key     |
| `qa-verifier`       | Verifikasi di contoh Vue/Nuxt                   |

Saat mendelegasikan, beri setiap agent file yang tidak beririsan. `theme.ts`, `client/styles/tokens.ts`, dan `client/styles/*-styles.ts` dipakai hampir semua bagian, jadi hanya satu pemilik per putaran. Agent utama menjalankan pemeriksaan terakhir.
