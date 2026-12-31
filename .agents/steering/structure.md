---
inclusion: always
---

# Tiksara: Structure

## Penempatan

| Yang ditambah | Tempat |
| --- | --- |
| Komponen/komposable UI baru | `packages/tiksara/src/client/<domain>/`, di domain yang sudah sesuai (`surface`, `panel`, `inspector`, `picker`, `corners`, `dots`, `voice/...`) |
| CSS overlay | String di `client/styles/<nama>-styles.ts` atau `*-styles.ts` domainnya; gabungkan ke `TOKEN_STYLES` / `SURFACE_STYLES` / `RECORDER_STYLES` atau stylesheet yang sudah ada |
| Token overlay | `packages/tiksara/src/theme.ts`, lalu `design/themes/tiksara/DESIGN.md` dan `tokens.json` |
| Konstanta tata letak surface | `client/surface/dock-geometry.ts` |
| Urutan lapisan | `client/styles/tokens.ts` (`Z_INDEX`) |
| Komponen dasar bersama (tombol, ikon, tooltip, popover, portal) | `client/shell/`, `client/view/` |
| Gerak masuk/keluar/morph | `client/motion/` |
| Ikon inline | `client/shell/icons.tsx` atau ikon domain |
| Deteksi override, class grouping, properti, corner | `src/rules/` |
| Scan pohon komponen Vue | `client/vue/` |
| Aturan override token teks di elemen HTML biasa | `src/rules/elements/` |
| Penjadwalan scan dan pengukuran override | `client/overrides/` |
| Pembacaan properti tipografi dari stylesheet halaman | `client/stylesheets/` |
| Code excerpt dan expander | `client/code/` |
| Klien dev route dan status ketersediaannya | `client/route/` |
| Tema halaman dan font overlay | `client/theme/` |
| Handler dev route | `server/handler.ts`; guard di `server/guard/`, body di `server/request-body.ts`, jawaban di `server/json-response.ts` |
| Sumber file proyek dan batas path | `server/source/` |
| Pemilihan/pembukaan editor | `server/editor/` |
| Adapter Vite dan penanda template | `server/adapters/` |
| Sesi voice, agent, transcriber, follow, apply, MCP | `server/voice/` |
| Kontrak wire client-server | `src/protocol.ts` |
| Kode pure bersama client/server | `src/voice/`, `src/source/`, `src/host/`, atau file shared (`clock.ts`, `element-markdown.ts`, `protocol.ts`, `theme.ts`) |
| Entry mount overlay | `src/vue/tiksara.tsx` |
| Field config | `rules/define-config.ts` + `rules/class-groups.ts` + `docs/configuration.md` + template config |
| Opsi server/voice | `server/options.ts` / `server/voice/voice-options.ts` + `docs/configuration.md` / `docs/voice.md` |

Folder sumber maksimal 8 file non-test (`*.test.ts(x)` dan file tersembunyi tidak dihitung; subfolder dihitung terpisah). Jangan memakai nama file `utils.*` atau `helpers.*`; namai sesuai domainnya (`dock-geometry.ts`, `call-sites.ts`, `untrusted-text.ts`).

## Arah dependensi

```text
client/**  ──tidak boleh──▶  server/** atau node:*
server/**  ──tidak boleh──▶  client/**
pure (host, rules, source, voice, clock, element-markdown, protocol, theme)
           ──tidak boleh──▶  node:*, server/**, client/**, atau global runtime
```

Aturan ini ditegakkan `oxlint.config.ts` lewat `no-restricted-imports` dan `no-restricted-globals`. Butuh data dari runtime di modul pure? Terima sebagai parameter. Butuh fungsi yang sama di client dan server? Taruh di modul pure bersama. Jangan menyalin logika.

Di dalam client, alur umumnya:

```text
layer.tsx → surface/ (bar, panel, sheet, pin)
         → panel/ → inspector/, corners/, voice/view/
         → picker/ → dots/
         → overrides/ → vue/ → rules/ (pure)
```

`client/styles/*` dan `*-styles.ts` tidak mengimpor komponen; styles hanya string yang dirakit. `theme.ts` tidak mengimpor apa pun dan dipakai kedua build.

## Kontrak kunci

### Deteksi dan pengukuran override

- `client/vue/vue-overrides.ts` membaca pohon instance Vue dari container aplikasi, melalui fragment, slot, Suspense, dan async component. Elemen dianggap milik komponen yang menulisnya di template (termasuk slot); template komponen yang dipantau tidak dilaporkan.
- Aturan penemuan dan grouping class/properti ada di `rules/` (`class-groups.ts`, `style-groups.ts`, `find-overrides.ts`, `props/`). Custom class dibaca lewat properti yang diberikan stylesheet halaman (`client/stylesheets/`).
- `client/vue/element-overrides.ts` memindai elemen HTML biasa bila `elements: true`. Rule per class dari `client/stylesheets/class-rules.ts`, keputusan di `rules/elements/token-overrides.ts`. Class dan style dibaca dari vnode, bukan DOM, dan hanya tag yang ditulis aplikasi yang dilaporkan: yang punya penanda template, atau yang ditulis komponen aplikasi sendiri (JSX). Urutan menang mengikuti layer, specificity, lalu urutan tulis. Nilai di lebar atau state lain diukur `strip/measure-elsewhere.ts` dan dilewati bila bergantung pada viewport.
- Call site dikelompokkan di `client/overrides/call-sites.ts`. Scan dijadwalkan ulang saat DOM berubah dan tiap detik; dot hanya untuk elemen dalam 600px viewport/scroll area.
- Pengukuran dilakukan dengan me-render ulang komponen tanpa override lalu membaca computed style, lalu mengembalikan props dalam task yang sama. Untuk elemen biasa, class dan inline style dilepas langsung dari elemennya lalu dikembalikan (`strip/strip-element.ts`); perubahan dari aplikasi selama dilepas selalu menang. Jangan mengubah nilai DOM halaman secara permanen.
- Nested corner diukur di `client/corners/measure/` dengan toleransi ±1px. Hanya radius yang benar-benar digambar yang dihitung.

### Dev route dan pairing

- `server/handler.ts` menangani `/api/tiksara`. Sebelum work apa pun, guard memeriksa host, `Sec-Fetch-Site`, alamat peer, dan header pairing.
- `server/guard/pair-listener.ts` membuka listener di `127.0.0.1` dan memberi token hanya ke halaman lokal; client menyimpannya di memori dan mengirim header di setiap request yang membutuhkan data. Endpoint `/status` saat belum berpasangan menjawab 200 dengan port pairing, bukan data.
- `server/adapters/vite.ts` memasang middleware, plugin penanda template Vue (hanya development), dan membaca env yang diizinkan. `server/adapters/vue-templates.ts` menambahkan penanda `file:line:column` lewat vnode hook yang tidak masuk DOM/props.
- Respons error memakai `json-response.ts`; body divalidasi di tepi. Jangan menambah endpoint tanpa guard yang sama.

### Shadow portal, font, dan styles

- `vue/tiksara.tsx` membuat container detached, aplikasi Vue sendiri, lalu portal layer ke shadow root (`client/shell/portal/`). Scan halaman tidak menemukan overlay.
- `client/theme/overlay-font.ts` mendaftarkan `Tiksara Sans` ke `document.fonts` dari WOFF2 yang diinline saat build (`tsdown.config.ts`, loader `.woff2` → data URL). Shadow root tidak bisa memuat `@font-face`.
- `client/styles/tokens.ts` merakit `TOKEN_STYLES` dari `themeTokens(".dt")` dan aturan dasar; styles domain diinjeksi sebagai string. Jangan menambah `<style>` global di halaman.

### Surface dan geometri

- `client/surface/dock-geometry.ts` adalah satu tempat untuk `SURFACE_GAP` (12), `PANEL_WIDTH` (320–760, default 420), `PIN_MIN_VIEWPORT` (720), `SNAP_MS` (280), `PINNED_SHARE` (0.6), ukuran sheet (`SHEET_SHARE` 0.5/0.9, lantai 420px), velocity/glide, rubber band, dan penentuan placement.
- Surface punya tiga state: bar, panel mengambang, panel pinned. Di bawah 720px panel menjadi sheet di tepi atas/bawah. Jangan menulis ulang angka geometri di komponen.

### Tema

- `client/theme/page-theme.ts` membaca tema halaman berurutan: class `dark`/`light` atau atribut `data-theme`/`data-mode`/`data-color-mode`/`data-color-scheme`/`data-bs-theme` di `<html>`/`<body>`, `color-scheme` di `<html>`, kecerahan latar, lalu preferensi sistem. Pilihan switch disimpan per situs dan mengalahkan tema halaman.
- Token light dan dark ada di `theme.ts`; `themeTokens(selector)` menghasilkan CSS untuk selector `.dt`.

### Voice

- Sesi direkam di browser (`client/voice/record/`), dikirim ke dev route, dan disimpan di folder data pengguna per proyek di luar repo. Tangkapan layar dan feed follow juga di sana.
- `client/voice/view/` adalah UI panel voice; `client/voice/feedback/` kartu dan screenshot; `follow/` status feed `tiksara next`/`tiksara mcp`; `edits/` edit mode yang dimulai hanya bila `voice.apply` aktif.
- `server/voice/` memegang penyimpanan sesi, daftar agent/transcriber, endpoint, key, dan route. Teks user/elemen/agent lewat `untrusted-text.ts` sebelum masuk prompt/markdown.
- Key speech-to-text disimpan di folder konfigurasi pengguna, bukan repo; detail di `security-rules.md`.

### Config dan protokol

- `rules/define-config.ts` memvalidasi `tiksara.config.ts` dengan Zod strict dan mengumpulkan semua issue sekaligus. `rules/class-groups.ts` adalah daftar properti yang dipantau; jangan mendefinisikan ulang di client.
- `protocol.ts` adalah kontrak tipe antara client dan server (termasuk header pairing dan bentuk body). Mengubahnya berarti memperbarui kedua sisi, test, dan `docs/configuration.md`/`docs/how-it-works.md` bila perilaku terlihat berubah.
- `server/options.ts` menggabungkan opsi `tiksara()` dengan env `TIKSARA_*`/key yang dibaca; opsi voice divalidasi `server/voice/voice-options.ts`. Error konfigurasi harus menggagalkan startup dengan pesan yang menyebut cara memperbaikinya.

## Test dan fixture

- Test tinggal di `__tests__/` atau `*.test.ts(x)` di sebelah kode. Fixture bersama di `testing/` (mis. `client/testing/`).
- File non-test di dalam `testing/` dan `__tests__/` ikut dihitung terhadap batas 8 file di foldernya (`scripts/check-repo.ts`), jadi pecah fixture ke subfolder bila perlu.
- Test DOM memakai Vitest + jsdom (`client/testing/jsdom-setup.ts`); test pure rules/server berjalan tanpa DOM.
