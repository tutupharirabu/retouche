---
inclusion: always
---

# Tiksara: Tech

## Stack

| Bagian | Pilihan |
| --- | --- |
| Bahasa | TypeScript ESM, JSX Vue (`jsxImportSource: "vue"`), target ES2022, TypeScript rc 7.1 di workspace |
| Peer | `vue` ^3.5.0, `vite` >=5.0.0 (opsional untuk pemakaian non-Vite) |
| Build | `tsdown` 0.23 (`tsdown.config.ts`), entry `cli`, `config`, `index`, `vite`; plugin Babel Vue JSX; `.woff2` diinline sebagai data URL |
| Test | Vitest 5 + jsdom, `@testing-library/dom` |
| Lint/format | oxlint (extends ultracite core/vue/anti-slop, `typeAware`), oxfmt, `scripts/check-repo.ts` |
| Runtime dependency | `@agentclientprotocol/sdk`, `zod` |
| Dev dependency utama | `vue`, `vite`, `rolldown`, `tsdown`, `vitest`, `jsdom`, `msw`, `@testing-library/dom`, `@floating-ui/dom`, `@zumer/snapdom`, `sugar-high` |
| Runtime | Bun 1.4.4 (dipin di `package.json`), Node 24.15+ untuk build/test (CI utama), paket mendukung Node >= 20.9 |
| Overlay | Aplikasi Vue sendiri di detached div + shadow root; CSS sebagai string; font Tiksara Sans dibundel |
| Docs | Markdown statis di `docs/`, `README.md`, `packages/tiksara/PROMPT.md`; tidak ada situs docs |

Contoh (`examples/vue`, `examples/nuxt`) menginstal tarball hasil `bun run pack` dan tidak berjalan di CI; oxlint mengabaikan `examples/**`.

## Perintah

```sh
bun install
bun run dev            # tsdown --watch: rebuild paket tiap berubah
bun run build          # build packages/tiksara/dist
bun run pack           # build lalu pack packages/tiksara/tiksara.tgz
bun run check          # oxlint, oxfmt --check, scripts/check-repo.ts
bun run typecheck      # tsc root + tiap workspace (client/server tsconfig)
bun run test           # Vitest (semua test paket) di jsdom
bun run fix            # oxlint --fix lalu oxfmt
bun run check:package  # pasang tarball di app tmp, cek export/CLI/notices dengan Vue/Vite tertua; CI menjalankannya di Node 20.9
bun run prompt         # pack lalu jalankan dist/cli.js prompt --local
```

Melihat overlay di halaman:

```sh
bun run pack
cd examples/vue        # atau examples/nuxt
npm install
npm run dev
```

npm menyimpan salinan tarball. Setelah `bun run pack` berikutnya, hapus `node_modules/tiksara`, `node_modules/.vite`, dan `package-lock.json` di example lalu `npm install` lagi. Setelah upgrade Tiksara, restart dev server agar route memakai versi baru.

## Verifikasi

| Perubahan | Minimal yang dijalankan |
| --- | --- |
| Dokumen, aturan, `DESIGN.md`, `tokens.json` | `bun run check`; pastikan token di `tokens.json` sama dengan `theme.ts` |
| Token atau style overlay | `bun run check`, `bun run typecheck`, test komponen yang tersentuh, lalu cek overlay nyata di example |
| Komponen UI, panel, inspector, picker, surface | `bun run check`, `bun run typecheck`, test terkait, lalu overlay di 390px dan 1280px, tema terang/gelap, pinned/floating/sheet, fokus keyboard, reduced motion |
| Deteksi/measure override, corner, config | test Vitest untuk aturan itu (tambahkan kasus untuk perilaku baru) + `bun run typecheck` |
| Handler/guard/pairing/route server | test Vitest guard/route; jangan melemahkan test host/origin/mesin/pairing lama |
| Voice, agent, transcriber, follow, apply | test Vitest terkait; untuk apply pastikan `voice.apply` tetap default false dan test izin tetap benar |
| Export paket, entry build, dependency/font yang dibundel | `bun run build`, `bun run pack`, `bun run check:package`, perbarui `packages/tiksara/licenses/THIRD-PARTY-NOTICES.md` bila perlu |
| Opsi/config baru | test schema/config + perbarui `docs/configuration.md` atau `docs/voice.md` |

Test dijalankan tanpa seluruh suite bila satu file cukup: `bunx vitest run <path>`. Contoh dijalankan manual di browser; tidak ada E2E otomatis.

## CI dan rilis

`.github/workflows/ci.yml`:

- `verify` (ubuntu, Node 24): `bun install --frozen-lockfile`, `bun run check`, `bun run typecheck`, `bun run test`, `bun run pack`, lalu Node 20.9.0 dan `bun run check:package`.
- `windows` (windows-latest, Node 24): `bun run pack`, `bun run check:package`, `bun run test`.
- Berjalan pada push ke `main`/`development` dan semua PR. `permissions: contents: read`.

Gitflow (`CONTRIBUTING.md`):

| Branch | Mulai dari | Gabung ke | Isi |
| --- | --- | --- | --- |
| `main` | — | — | Rilis terbit, bertag `vX.Y.Z` |
| `development` | `main` | — | Integrasi sebelum rilis berikut |
| `feature/<nama>` | `development` | `development` | Satu perubahan |
| `release/<versi>` | `development` | `main`, lalu `development` | Naikkan versi dan perbaikan terakhir |
| `hotfix/<versi>` | `main` | `main`, lalu `development` | Perbaikan mendesak |

Rilis: buka `release/<versi>` dari `development`, ubah versi di `packages/tiksara/package.json`, buka PR ke `main`, merge dengan merge commit, tag merge commit `v<versi>`, lalu PR `release/<versi>` ke `development`. `main` dan `development` dilindungi; `verify` dan `windows` wajib lolos. Belum ada publikasi npm; jangan pernah commit token npm atau `.npmrc` repo.

## Catatan lingkungan

- Overlay hanya tampil di hostname loopback (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`) kecuali `anyHost: true`. Dev server di container/remote tidak bisa dipakai untuk code view dan voice karena pairing butuh browser dan server di mesin yang sama.
- `Content-Security-Policy` development harus mengizinkan inline `<style>`, `blob:`/`data:` image, koneksi ke `http://127.0.0.1:*`, dan (untuk key speech-to-text) blob audio worklet. `Permissions-Policy` harus mengizinkan mikrofon untuk voice.
- `server/options.ts` membaca env `.env`, `.env.local`, dan varian mode lewat plugin Vite, tetapi hanya `TIKSARA_*` dan key provider/stt yang memang dibaca Tiksara. Key tidak pernah sampai browser.
- Untuk menambah editor, host, atau agent baru ikuti daftar di `protocol.ts`/`options.ts`/`voice-options.ts`; semuanya divalidasi saat startup.

## Belum ada

- Publikasi npm.
- Test E2E browser otomatis untuk overlay.
- CI untuk `examples/`.
