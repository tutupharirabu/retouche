---
inclusion: always
---

# Tiksara: Project Conventions

## Produk

Tiksara adalah dev overlay untuk aplikasi Vue 3.5+ (Vite) dan Nuxt 4. Ia menandai setiap elemen yang call site-nya meng-override tipografi komponen yang dipantau, dan setiap sudut bertingkat yang radiusnya tidak cocok dengan wadahnya. Developer melihat call site, komponen, dan diff terukur, lalu menghapus override atau mengizinkannya lewat `allow`. Sesi voice merekam apa yang dikatakan sambil menunjuk halaman, lalu mengubahnya menjadi kartu feedback untuk coding agent. Paket MIT, repo publik.

| Bagian | Tempat | Peran |
| --- | --- | --- |
| Bar dan panel | `client/surface/`, `client/panel/` | Satu surface yang bermorf dari bar menjadi panel; di layar < 720px menjadi sheet |
| Dot dan garis | `client/dots/`, `client/corners/` | Pin ochre di ujung teks yang di-override, ikon sudut untuk nested corner |
| Inspector | `client/inspector/` | Diff properti, hold to compare, code trace, prompt perbaikan/allow |
| Picker dan catatan | `client/picker/` | Bidik elemen dengan pointer/keyboard/drag, kartu catatan, penanda, tray catatan |
| Voice sessions | `client/voice/` | Start screen, live caption, kartu feedback, sesi tersimpan, follow agent, edit mode |
| Dev route | `server/` | Baca file sumber, buka editor, sesi voice, key, feed follow, apply |
| Plugin dan mount | `server/adapters/`, `vue/` | Plugin Vite + penanda template Vue; `mountTiksara` |

Detail modul ada di `structure.md`; perintah, verifikasi, dan rilis ada di `tech.md`.

## Istilah

| Konsep | Di layar/dokumentasi | Di kode |
| --- | --- | --- |
| Komponen yang dipantau | watched component | `components` di config, `Overrides` |
| Elemen HTML biasa yang menimpa token teksnya | plain element | `elements` di config, `ElementOverride` |
| Class yang menetapkan font-size bersama line-height, letter-spacing, atau font-weight | text token | `carries`, `TokenGroup` |
| Override tipografi di call site | override | `Override`, `override` |
| Lokasi pemakaian komponen | call site | `callSite`, `site` |
| Override yang diizinkan | allowed override | entri `allow`, `allowed` |
| Radius sudut anak yang tidak cocok | nested corner | `corner`, `Corners` |
| Elemen yang dibidik picker | pointed/picked element | `picked`, `pointed` |
| Catatan pada elemen | note | `note`, `notes` |
| Rekaman suara + pointer + screenshot | session, voice session | `voice`, `session` |
| Kalimat user yang direkam | what you said / passage | `passage`, `said` |
| Kartu hasil agent | feedback card | `feedback`, `card` |
| Agent yang menulis kartu | writer | `writer`, `agent` |
| Halaman yang memasang overlay | host page / app | `host`, root aplikasi |
| Token pairing browser-server | pairing token | `PairToken`, `REQUEST_HEADER` |
| Batas antar client dan server | dev route | `/api/tiksara` |

Identifier domain dan nama file berbahasa Inggris. Dokumentasi publik dan UI overlay berbahasa Inggris; aturan agen di `.agents/` berbahasa Indonesia.

## Semantik config

`tiksara.config.ts` diekspor lewat `defineConfig` dan divalidasi oleh `rules/define-config.ts`. Field yang tidak dikenal, salah ketik, atau kosong membuat scanning berhenti dan panel menampilkan semua masalah di `Config issues`.

| Field | Aturan |
| --- | --- |
| `components` | Wajib minimal satu nama, kecuali `elements: true`. Nama yang dipakai Vue: `Heading.vue` → `Heading`; di Nuxt subfolder membawa folder (`components/ui/Heading.vue` → `UiHeading`) |
| `elements` | Opsional, bawaan mati. `true` memeriksa elemen HTML di template yang class atau inline style-nya mengganti `line-height`, `letter-spacing`, atau `font-weight` milik token teks di elemen itu, dari CSS apa pun (Tailwind, CSS Modules, scoped, CSS biasa). Nilai yang sama dengan token tetap dilaporkan |
| `allow` | Array opsional. Tiap entri wajib punya minimal satu dari `classes`, `properties`, atau `corners: true`. `component` opsional; tanpa itu entri berlaku untuk semua komponen yang dipantau dan elemen biasa. Untuk elemen biasa, `component` berisi nama tag (`"p"`) |
| `allow.*.classes` | Glob nama class, varian Tailwind diabaikan |
| `allow.*.properties` | Salah satu dari `WATCHED_GROUPS`: `font-size`, `font-weight`, `font-family`, `line-height`, `letter-spacing`, `font-style`, `text-transform`, `text-decoration`, `font-variant-numeric`, `font-smoothing`, `text-color` |
| `allow.*.corners` | `true` mempertahankan nested corner untuk komponen itu (atau semua bila tanpa `component`) |
| `props` | Memetakan prop call site ke properti yang ditulisnya: satu properti, array properti, `"style"`, atau `"condition"`. `className` dan `style` selalu dibaca dan tidak boleh ditulis ulang |

Field, opsi dev server, dan variabel `TIKSARA_*` lengkap ada di `docs/configuration.md`. Opsi voice ada di `docs/voice.md`.

## Batas data dan keamanan

- Dev route hanya aktif di development dan hanya menjawab halaman yang berpasangan lewat listener `127.0.0.1`, dari origin aplikasi sendiri, di host yang diizinkan. Jangan melemahkan aturan ini; detail di `.agents/rules/security-rules.md`.
- Sesi voice dan key disimpan di folder data/konfigurasi pengguna di luar proyek, bukan di repo. `voice.apply` mati secara default; menyalakannya berarti halaman tepercaya bisa meminta agent mengedit repo.
- Key speech-to-text yang diketik dari halaman dikirim sekali, diverifikasi sebelum disimpan, dan tidak pernah dikembalikan ke halaman. Key dari env/`.env.local` tidak pernah masuk browser.
- Overlay hanya membaca file sumber di dalam root proyek, tanpa `node_modules` dan tanpa path keluar root.

## Nilai yang harus diubah bersamaan

Mengubah satu saja menimbulkan bug atau dokumen yang berbohong.

| Nilai | Tempat |
| --- | --- |
| Token `--rt-*` (warna, radius, ukuran teks, easing, opacity) | `packages/tiksara/src/theme.ts`, `design/themes/tiksara/tokens.json`, `design/themes/tiksara/DESIGN.md` |
| `EASE_MORPH` | `theme.ts` (`--rt-ease-morph`), `tokens.json`, `DESIGN.md` |
| Urutan `Z_INDEX` | `client/styles/tokens.ts`, `DESIGN.md` §5 |
| Jarak surface 12px (`SURFACE_GAP`) | `client/surface/dock-geometry.ts`, styles yang memakai `SURFACE_GAP`, `DESIGN.md` §5 |
| Lebar panel 320/420/760 (`PANEL_WIDTH`) dan `PINNED_SHARE` 0.6 | `client/surface/dock-geometry.ts`, `DESIGN.md` §5 |
| Breakpoint pin/sheet 720px (`PIN_MIN_VIEWPORT`) | `client/surface/dock-geometry.ts`, media query di `surface-styles.ts`/`notes-styles.ts`/`composer-styles.ts`/`live-styles.ts`, `DESIGN.md` §5 |
| Snap, geser, dan rubber band (`SNAP_MS`, `DECELERATION`, `RUBBER_*`) | `client/surface/dock-geometry.ts`, `DESIGN.md` §7 |
| Batas sheet setengah/layar (50%/90%, lantai 420px) | `dock-geometry.ts` (`sheetHeight`, `SHEET_SHARE`, `HALF_SHEET_FLOOR`), `DESIGN.md` §5 |
| Field `tiksara.config.ts` | `rules/define-config.ts`, `rules/class-groups.ts`, `docs/configuration.md`, `packages/tiksara/templates/tiksara.config.ts` |
| Opsi dev server dan env `TIKSARA_*` | `server/options.ts`, `server/adapters/`, `docs/configuration.md` |
| Opsi `voice` dan key preset | `server/voice/voice-options.ts`, `server/voice/transcribers/transcriber-presets.ts`, `docs/voice.md` |
| Entry build dan export paket | `packages/tiksara/tsdown.config.ts`, `packages/tiksara/package.json` (`exports`, `bin`, `files`), `scripts/check-package.ts` |
| Modul/font yang dibundel | `packages/tiksara/THIRD-PARTY-NOTICES.md`, `bun.lock`, `check:package` |
| Versi paket | `packages/tiksara/package.json`, branch `release/<versi>`, tag `v<versi>` |
| Header protokol | `packages/tiksara/src/protocol.ts`, client/server yang memakainya |
| Batas folder dan nama file | `scripts/check-repo.ts`, `structure.md` |

## Bahasa dan copy

- UI overlay: bahasa Inggris, sentence case, sapaan langsung ("you"), tombol menyebut hasilnya. Belum ada i18n di overlay.
- Dokumentasi publik (`README.md`, `docs/**`, `CONTRIBUTING.md`, `SECURITY.md`, `packages/tiksara/PROMPT.md`): bahasa Inggris.
- Aturan agen (`AGENTS.md`, `.agents/**`): bahasa Indonesia.
- Pesan error menyebut apa yang terjadi dan langkah berikutnya, tanpa membocorkan path di luar proyek atau secret.

## Dokumentasi

| Dokumen | Isi |
| --- | --- |
| `README.md` | Halaman untuk calon pengguna: instalasi, setup, fitur, batas |
| `packages/tiksara/README.md` | Isi yang sama untuk halaman paket di npm dan GitHub Packages, ditambah instalasi dari GitHub Packages. Tautan dan gambar memakai URL penuh. Baru tampil setelah versi baru terbit |
| `docs/overlay.md` | Cara memakai dot, bar, panel, inspector, corner, picker, catatan, keyboard |
| `docs/configuration.md` | `tiksara.config.ts`, opsi dev server, header keamanan, opsi `mountTiksara` |
| `docs/voice.md` | Sesi voice, kartu, follow, edit mode, penulis, transcriber, key |
| `docs/how-it-works.md` | Cara deteksi, pengukuran, dev route, dan batasan |
| `packages/tiksara/PROMPT.md` | Prompt setup yang dicetak `tiksara prompt` untuk agent |
