---
description: Aturan kerja UI Tiksara - token, komponen, gerak, aksesibilitas, teks, dan gerbang kualitas visual overlay development. Baca sebelum mengubah UI, lalu lanjut ke DESIGN.md.
globs:
  [
    "packages/tiksara/src/client/**",
    "packages/tiksara/src/theme.ts",
    "design/**",
  ]
---

# Tiksara: Design Rules

**Buka `design/themes/tiksara/DESIGN.md` sebelum menulis markup atau CSS.** File ini hanya mengatur cara bekerja; nama token, daftar komponen, dan angka ada di sana. Kalau berbeda, `DESIGN.md` yang berlaku.

## 1. Sebelum mengubah UI

1. Baca `DESIGN.md`.
2. Cari token di `packages/tiksara/src/theme.ts` dan class yang sudah ada di `client/styles/*-styles.ts` serta `client/voice/**/*-styles.ts`. Jangan membuat varian baru untuk kebutuhan yang sudah tertutup.
3. Tentukan state yang terdampak: kosong, memuat, gagal, nonaktif, fokus, terpilih, pinned, sheet, atau fase voice (start, recording, paused, menulis kartu, gagal).
4. Tentukan perilakunya di layar < 720px, pointer kasar, reduced motion, forced colors, dan tanpa backdrop-filter.
5. Perubahan arah visual besar diajukan dulu. Untuk beberapa pilihan, tunjukkan perbandingannya.

## 2. Token dan komponen

- Pakai token `--rt-*` dari `theme.ts`. Token yang salah nama gagal tanpa pesan, jadi cari namanya dulu. Kebutuhan warna baru mendapat token peran baru di `theme.ts`, bukan nilai mentah di komponen.
- Token berubah → perbarui `theme.ts`, `DESIGN.md`, dan `tokens.json` di perubahan yang sama. `theme.ts` adalah sumber kebenaran; `tokens.json` menyalinnya.
- Tombol memakai salah satu pola di `DESIGN.md` §6: `.dt-btn` (`data-variant="primary"` hanya untuk aksi utama), `.icon-btn` untuk kontrol ikon, `.dt-tab` di dalam `.dt-well` untuk pilihan tersegmen, `.dt-lens` untuk saringan, dan `.dt-copy` untuk tombol salin yang berubah state.
- CSS ditulis sebagai string di `client/styles/` atau `*-styles.ts` domainnya dan masuk ke shadow root lewat `TOKEN_STYLES`/`SURFACE_STYLES` dan seterusnya. Jangan menambah CSS global halaman atau Tailwind untuk overlay.
- Shadow root tidak bisa mendeklarasikan `@font-face`. Font overlay didaftarkan ke `document.fonts` oleh `registerOverlayFont()` di `client/theme/overlay-font.ts` dengan nama `Tiksara Sans`, dan tidak pernah menimpa font halaman.
- Warna, radius, dan teks memakai `--rt-*`. Ukuran tombol/ruang yang belum bertoken boleh memakai angka yang sudah ada; jangan menambah skala kedua.
- Jangan menambah font, library ikon, emoji sebagai ikon, glassmorphism baru, gradien dekoratif, atau warna aksen kedua. Efek glass yang ada (`.glass`) memakai token dan wajib punya fallback opaque.
- Ikon adalah SVG inline dengan `currentColor` dari `client/shell/icons.tsx` atau ikon domain; jangan menambah set ikon.

## 3. Aksesibilitas

Target WCAG 2.2 AA:

- Kontras teks minimal 4.5:1, batas kontrol dan fokus minimal 3:1. Token `--rt-text-ghost` di bawah 4.5:1; hanya untuk grip dan handle dekoratif, bukan teks.
- Target sentuh minimal 44px pada `pointer: coarse` lewat `--hit`. Kontrol kecil di bar/panel memakai `min-height: 44px` atau pseudo-element hit area seperti `.dt-grip::after`.
- `:focus-visible` selalu terlihat (`2px solid var(--rt-accent-ink)`, offset 2px; di dalam head/tombol offset negatif sudah ada). Jangan menghapus outline.
- Kontrol ikon yang hanya simbol punya `aria-label` dan `title`. Toggle memakai `aria-pressed`; pilihan tab memakai `aria-pressed`/`aria-expanded` sesuai pola yang ada.
- Menu, popover, dan dialog menutup dengan Escape, klik di luar, dan mengembalikan fokus ke pemicunya. Elemen di note card dan panel harus bisa dijangkau keyboard.
- `forced-colors` menggantikan shadow/tint yang membawa state; tambahkan fallback `CanvasText`/`SelectedItem` bila menambah edge atau state baru.
- Gambar dan SVG dekoratif `aria-hidden="true"`; SVG bermakna punya label.
- Jangan mengandalkan hover saja untuk informasi penting; detail yang sama harus tampil lewat fokus, ketuk, atau teks.
- Keyboard shortcut yang ditambah harus dicatat di `docs/overlay.md`.

## 4. Gerak

- Gerak harus menjelaskan sesuatu: bar tumbuh menjadi panel, pilihan meluncur ke tab baru, dot masuk/keluar, voice menulis kata yang datang, agent berjalan.
- Durasi dan easing diambil dari `DESIGN.md` §7. Keluar lebih cepat daripada masuk.
- Setiap gerak baru punya perilaku `prefers-reduced-motion`: transform, scale, dan animasi mati; feedback warna/opacity tetap ada. Blok global ada di `client/styles/tokens.ts`, per komponen di file styles masing-masing.
- Jangan menambah animasi `width`, `height`, `top`, atau `left` baru. Morf surface, expand note card, dan tinggi fold voice adalah pengecualian yang sudah ada dan terukur.
- Gerak dan enter/leave yang bisa disela tidak boleh melompat saat diklik cepat; lihat `client/motion/`.
- Kelancaran dinilai dari build/overlay nyata, bukan dari membaca kode.

## 5. Teks

- **UI overlay berbahasa Inggris saja**, sentence case. Belum ada lapisan i18n di overlay; jangan menambah bahasa sendiri. Dokumentasi publik (`README.md`, `docs/`) juga bahasa Inggris; aturan agen di `.agents/` berbahasa Indonesia.
- Tombol menyebut hasil atau tindakan konkretnya: "Start recording", "Copy all", "Copy what's left", "Pin beside the page", "Update to 0.2.0". Bukan "OK".
- Pesan gagal menyebut apa yang terjadi dan langkah berikutnya: mis. `Tiksara cannot open code in "…": set TIKSARA_EDITOR to cursor, vscode, webstorm, windsurf, zed.` Jangan hanya "Error".
- Label singkat untuk kontrol: "Written by", "As you talk", "Sessions", "No overrides". Istilah produk konsisten dengan `DESIGN.md` §9 dan `project-conventions.md`.
- Teks yang diproses (catatan, nama elemen, kode, output agent) tampil sebagai teks/potongan kode, bukan HTML mentah.

## 6. Mencatat koreksi

Koreksi desain dari user dicatat di bagian `DESIGN.md` yang sesuai, dengan tanggal dan kata-kata aslinya di komentar. Jangan menambah aturan selera yang tidak pernah dikatakan user, dan jangan mengarang alasannya.

## 7. Gerbang kualitas

Sebelum menyatakan selesai, periksa:

- Overlay di `examples/vue` atau `examples/nuxt` (pakai tarball hasil `bun run pack`) pada 390px dan 1280px, tema terang dan gelap: bar → panel, pinned dan floating, sheet, picker, note card, inspector, voice place bila tersentuh.
- Fokus keyboard, Escape, state yang terdampak, dan reduced motion. Tanpa geser ke samping atau teks menabrak.
- `bun run check` dan `bun run typecheck` lolos; test yang menyentuh bagian berubah ikut dijalankan.
