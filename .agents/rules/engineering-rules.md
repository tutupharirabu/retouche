---
description: Aturan kerja Tiksara - scope, kode, batas modul, git, verifikasi, dan definisi selesai. Baca di setiap task.
---

# Tiksara: Engineering Rules

## Hard rules

- Jangan mengarang hasil verifikasi. Laporkan hanya perintah dan uji yang benar-benar dijalankan.
- Jangan commit, push, atau deploy tanpa diminta. Repo ini publik.
- Jangan mencetak, menyalin, atau meng-commit key, token, isi env, atau isi sesi suara pribadi. Jangan menambahkan `.npmrc` repo atau token npm.
- Jangan meninggalkan placeholder, stub, `TODO`, atau fallback palsu. Selesaikan perilaku sampai ujung atau laporkan yang menghalangi.
- Jangan melemahkan guard dev route, penolakan host/origin/mesin, pairing loopback, syarat `voice.apply`, atau pemisahan build produksi demi meloloskan fitur.
- Jangan mematikan fallback `prefers-reduced-motion`, `pointer: coarse`, `forced-colors`, atau `prefers-reduced-transparency` demi meloloskan tampilan.

## Rule precedence

1. Instruksi langsung user di sesi berjalan.
2. `.agents/steering/**` dan `design/themes/tiksara/DESIGN.md`.
3. `.agents/rules/**`.
4. `AGENTS.md` dan `README.md`.

Aturan keamanan tidak kalah oleh preferensi gaya. Kalau kode dan dokumen berbeda, perbaiki salah satunya di perubahan yang sama.

## Sebelum mengubah kode

1. Baca file yang diubah dan semua pemanggilnya.
2. Cek tabel "Nilai yang harus diubah bersamaan" di `project-conventions.md`.
3. Cari pola yang sudah ada dan pakai ulang. Jangan membuat konvensi kedua.
4. Untuk bug yang penyebabnya belum terbukti, reproduksi atau ukur dulu sebelum menambal.
5. Untuk perubahan UI, baca `DESIGN.md` dan `.agents/rules/design-rules.md`, lalu tentukan state yang terdampak.

## Scope

- Kerjakan yang diminta saja. Masalah lain cukup dilaporkan.
- Hapus kode yang dibuat usang oleh perubahanmu, termasuk selector CSS, token, tipe, test, dan komentar.
- Ajukan proposal dulu sebelum mengubah bentuk `tiksara.config.ts`, protokol client-server, opsi dev server, nama export paket, atau arah visual besar overlay.
- Perubahan kontrak yang dipakai lintas client dan server harus aditif dan memperbarui kedua sisi serta test-nya.

## Kode

- TypeScript strict (`tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `noUnusedLocals`, `noUnusedParameters`). Jangan menambah `any` atau `@ts-expect-error` tanpa alasan yang terbukti.
- Batas impor dari `oxlint.config.ts` mengikat:
  - `client/**` tidak mengimpor `node:*` atau `server/**`.
  - `server/**` tidak mengimpor `client/**`.
  - Modul pure (`host/**`, `rules/**`, `source/**`, `voice/**`, `clock.ts`, `element-markdown.ts`, `protocol.ts`, `theme.ts`) tidak memakai global runtime (`window`, `document`, `navigator`, `location`, `process`, `localStorage`, `sessionStorage`) dan tidak mengimpor node/server/client. Butuh data runtime? Jadikan parameter.
- Batas file dan fungsi: maksimal 400 baris (tanpa komentar dan baris kosong), 50 baris per fungsi, 3 parameter, kedalaman 3, tanpa ternary bersarang. Folder sumber maksimal 8 file non-test dan tidak memakai nama `utils.*` / `helpers.*` (`scripts/check-repo.ts`).
- Validasi di tepi memakai Zod: config di `rules/define-config.ts`, opsi server di `server/options.ts`, opsi voice di `server/voice/voice-options.ts`. Jangan menyalin aturan yang sama di komponen.
- Nilai bersama tinggal di satu tempat: token overlay di `theme.ts`, konstanta tata letak (`SURFACE_GAP`, `PANEL_WIDTH`, `PIN_MIN_VIEWPORT`, `SNAP_MS`) di `client/surface/dock-geometry.ts`, urutan lapisan di `Z_INDEX`, header protokol di `protocol.ts`.
- CSS overlay ditulis sebagai string di `packages/tiksara/src/client/styles/*.ts` atau `*-styles.ts` domainnya, lalu diinjeksi ke shadow root. Jangan menambah stylesheet global atau Tailwind untuk overlay.
- Komentar satu baris, hanya untuk "mengapa" yang tidak terlihat dari kode. Tanpa komentar naratif atau kode yang dikomentari.
- Jangan menambah dependency untuk beberapa baris logika; pakai stdlib atau yang sudah terpasang. Dependency baru butuh alasan konkret dan persetujuan user; pastikan `packages/tiksara/licenses/THIRD-PARTY-NOTICES.md` dan `check:package` tetap benar bila ada modul yang dibundel.

## Performa

- Overlay tidak boleh membebani halaman: dot hanya untuk elemen dalam 600px viewport/scroll area, satu baris per call site, scan ulang dijadwalkan bukan per elemen.
- Kerja per frame memakai `requestAnimationFrame`; lepas listener, observer, dan animasi saat komponen dilepas.
- Animasi memakai `translate`, `scale`, `opacity`, `filter`, `clip-path`, atau warna. Morf surface (`width`, `height`, `inset`) dan tinggi panel catatan adalah pengecualian terukur yang sudah ada; jangan menambah animasi layout baru di luarnya.
- Klaim "lebih cepat" butuh angka sebelum dan sesudah dari perilaku yang sama.

## Testing

- Test di `packages/tiksara/src/**/__tests__/**` atau `*.test.ts(x)` dengan Vitest + jsdom.
- Test baru harus membuktikan perilaku yang terlihat pemakai atau kontrak yang bisa rusak: deterministik, terisolasi, aman untuk suite penuh. Jangan menguji wiring, echo, teks sumber, default insidental, atau tautologi.
- Test yang rusak karena perubahan perilaku diperbarui; test yang mengunci kontrak mutable dihapus.
- Contoh di `examples/` tidak berjalan di CI dan diabaikan oxlint. Jangan menaruh test paket di sana.

## Git

- Model gitflow (`CONTRIBUTING.md`): `main` untuk rilis bertag `vX.Y.Z`, `development` untuk integrasi, `feature/<nama>` dari `development` dengan PR ke `development`, `release/<versi>` dan `hotfix/<versi>` dari/ke `main` lalu `development`.
- `main` dan `development` dilindungi. PR digabung dengan merge commit; jangan force-push atau menghapus branch itu.
- Format commit: `<type>(<scope>): <ringkas>` dalam bahasa Inggris. Tipe: `feat`, `fix`, `perf`, `style`, `refactor`, `docs`, `test`, `chore`, `ci`, `build`.
- Satu commit untuk satu tema. Rencana, laporan audit, dan screenshot uji tidak masuk repo.

## Definisi selesai

- Perilaku yang diminta jalan di overlay nyata, bukan hanya lolos build.
- Verifikasi sesuai `tech.md` §Verifikasi sudah dijalankan setelah edit terakhir.
- Tidak ada file sementara atau server uji yang masih hidup.
- Dokumen yang terdampak ikut diperbarui: token atau komponen → `DESIGN.md` dan `tokens.json`; config atau opsi → `docs/configuration.md`; perilaku overlay → `docs/overlay.md`; voice → `docs/voice.md`; kontrak modul → `structure.md`; perintah atau CI → `tech.md`; fitur yang terlihat pengguna → `README.md` dan `packages/tiksara/PROMPT.md` bila setup berubah.
- `packages/tiksara/licenses/THIRD-PARTY-NOTICES.md` dan `check:package` tetap benar bila dependency, export, atau modul yang dibundel berubah.

## Laporan akhir

Sebutkan hasil, file yang berubah, pemeriksaan yang dijalankan beserta hasilnya, dan yang belum diuji.
