# Tiksara: Agent Entry Point

Dev overlay for Vue 3 apps, Nuxt included. It marks every element whose call site overrides your design system's typography and every nested corner whose radius doesn't fit its container. The developer sees the call site, the component and a measured diff, then removes the override or allows it. Voice sessions turn what is said while pointing at the page into feedback cards for a coding agent. The package is MIT and the repo is public.

## Baca dulu

Setiap task:

1. `.agents/steering/project-conventions.md` — produk, istilah, semantik config, dan nilai yang harus diubah bersamaan
2. `.agents/steering/structure.md` — letak kode, batas modul, dan kontrak antar-bagian
3. `.agents/steering/tech.md` — stack, perintah, verifikasi, rilis
4. `.agents/rules/engineering-rules.md` — scope, kode, git, definisi selesai

Sesuai pekerjaan:

- Menyentuh UI, gerak, atau teks UI overlay: buka **keduanya**, `design/themes/tiksara/DESIGN.md` (token, komponen, angka) dan `.agents/rules/design-rules.md` (cara kerja)
- Menyentuh dev route, baca file sumber, pairing browser, key, atau agent: `.agents/rules/security-rules.md`

Routing skill dan agent: `.agents/rules/README.md`.

## Non-negotiables

- Overlay hanya hidup di development. `packages/tiksara/src/vue/tiksara.tsx` tidak memuat layer pada build produksi, dan dev route menolak host, origin, serta mesin yang tidak berhak. Jangan melemahkan guard, pairing, atau syarat `voice.apply`.
- Dev route bisa membaca file sumber, membuka editor, dan menjalankan coding agent. Perlakukan itu sebagai batas keamanan, bukan detail implementasi.
- Overlay tampil di shadow root sendiri. Warna, radius, gerak, dan ukuran teks memakai token `--rt-*` di `packages/tiksara/src/theme.ts`. Token berubah berarti `theme.ts`, `DESIGN.md`, dan `tokens.json` berubah bersamaan.
- Font overlay adalah Tiksara Sans (Instrument Sans yang dibundel). Jangan menambah font atau library ikon. Kode, key, dan blok kode tidak memakai font monospace.
- UI tetap jalan dengan `prefers-reduced-motion`, `pointer: coarse` (target 44px), `forced-colors`, dan `prefers-reduced-transparency`. Jangan menambah aturan yang mematikan fallback itu.
- Batas impor di `oxlint.config.ts` mengikat: client tidak mengimpor server/node, server tidak mengimpor client, dan modul pure tidak menyentuh global runtime atau layer lain. Folder sumber maksimal 8 file non-test dan tidak memakai nama `utils`/`helpers`.
- Commit, push, atau deploy hanya saat diminta. Fitur dibuat dari `development` lewat branch `feature/<nama>`; PR tujuan `development`. Jangan commit token npm atau `.npmrc` repo.
- Konfigurasi divalidasi dengan Zod di tepi (`rules/define-config.ts`, `server/options.ts`, `server/voice/voice-options.ts`), bukan dengan pemeriksaan tambahan di komponen.
- Perbarui dokumen yang terdampak: token/komponen → `DESIGN.md` dan `tokens.json`; field config atau opsi dev server → `docs/configuration.md`; perilaku overlay → `docs/overlay.md`; voice → `docs/voice.md`; kontrak modul → `structure.md`; perintah → `tech.md`.
