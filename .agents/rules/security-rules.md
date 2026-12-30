---
description: Aturan keamanan Tiksara - dev route, guard host/origin/mesin, pairing loopback, baca file sumber, editor, key, agent voice, dan build produksi.
globs:
  [
    "packages/tiksara/src/server/**",
    "packages/tiksara/src/client/route/**",
    "packages/tiksara/src/client/voice/**",
    "packages/tiksara/src/vue/**",
    "packages/tiksara/src/host/**",
    "packages/tiksara/src/protocol.ts",
    "docs/configuration.md",
    "docs/voice.md",
  ]
---

# Tiksara: Security Rules

Risikonya ada di dev route: ia membaca file sumber, membuka editor, menyimpan key, dan bisa menjalankan coding agent di mesin pengembang. Siapa pun yang bisa memanggil route itu dari halaman atau mesin lain bisa menyentuh repo itu. Karena itu guard adalah bagian dari kontrak, bukan optimasi.

## Dev route

- Route hanya hidup saat development: plugin Vite ber-`apply: "serve"`, dan `mountTiksara` memasang layer hanya bila `NODE_ENV !== "production"`. Jangan membuat handler, adapter Vite, atau pairing aktif pada build produksi.
- Semua request lewat guard di `server/guard/request-guard.ts`: Host tidak dikenal ditolak (DNS rebinding), `Sec-Fetch-Site` harus `same-origin`/`none` (kecuali aturan khusus host yang diizinkan), dan alamat peer harus loopback atau alamat mesin ini. Jangan menambah pengecualian tanpa test.
- Host diizinkan hanya loopback (`localhost`, `*.localhost`, `127.0.0.1`, `[::1]`) ditambah `allowedHosts`/`TIKSARA_HOSTS`. Bentuk entri dibatasi: hostname, `.domain`, atau `*.domain`; `*` lain ditolak saat startup. Jangan melonggarkan parser ini.
- Server berpasangan dengan halaman lewat listener di `127.0.0.1` (`server/guard/pair-listener.ts`). Token hanya keluar dari listener itu, dan request ke endpoint selain pertukaran pairing wajib membawa header pairing (`protocol.ts`, `same-secret.ts`); `/status` yang belum berpasangan hanya menjawab body unpaired dengan port pairing. Jangan menaruh token di URL, log, penyimpanan halaman, atau respons debug.
- `anyHost` hanya membuka overlay di host dev lain; ia tidak mengubah guard route. Tetap tampilkan alasan penolakan di overlay.
- Kalau menambah endpoint atau field protokol: ikuti `protocol.ts`, validasi body dengan Zod/`request-body.ts`, jawab lewat `json-response.ts`, dan pastikan guard tetap berjalan sebelum work dilakukan.

## File sumber, editor, dan path

- Root yang dibaca adalah root proyek Vite (atau `root` eksplisit). Semua path dibaca relatif terhadap root itu lewat `workspaceRelativePath` / `paths-below`; tolak path absolut, `..`, symlink keluar root, dan `node_modules`.
- Jangan mengirim isi file di luar repo, file biner, file >1 MB, atau daftar direktori pribadi. Route hanya membaca file sumber dalam root proyek yang lolos ekstensi (`SOURCE_EXTENSIONS`) dan batas 1 MB; panel/code view memotong baris yang dibutuhkan.
- Editor dipilih dari `EDITORS` terbatas (atau dari opsi `TIKSARA_EDITOR` yang divalidasi), lalu client menyusun URL scheme dengan path absolut yang sudah tervalidasi. Server tidak menjalankan editor lewat shell; jangan menambah editor dengan `exec` string atau membuat route yang meneruskan teks bebas dari halaman sebagai argumen.
- Tolak request dari origin lain meskipun guard host lolos.

## Penolakan request dan CORS

- Jangan menambah header CORS longgar, proxy bypass, atau `Access-Control-Allow-Origin: *`. Route hanya melayani origin aplikasi sendiri.
- `Sec-Fetch-Site` tidak boleh dianggap opsional di luar aturan `allowedHosts` yang ada. Jangan mengganti dengan pemeriksaan `Origin` string yang lebih lemah.
- Error guard menyebut alasannya tanpa membocorkan secret atau path di luar proyek.

## Voice, key, dan agent

- `voice.apply` mati secara default. Saat mati, halaman tidak boleh bisa memulai `tiksara apply` atau menjalankan agent yang mengedit repo.
- Key speech-to-text dari halaman hanya dikirim sekali ke route, diverifikasi ke provider sebelum disimpan, dan tidak pernah dikembalikan lagi. Key disimpan di folder konfigurasi pengguna (`userConfigFolder`, `~/.config/tiksara/keys.json` atau padanan OS), dengan izin hanya untuk pemilik; jangan taruh di repo, env proyek, log, atau localStorage.
- Variabel env dari file `.env*` aplikasi hanya diambil yang berawalan `TIKSARA_` atau key yang memang dibaca Tiksara (`readsEnv`). Agent yang dijalankan tidak boleh mewarisi secret aplikasi lain. Jangan pernah menyarankan prefix `VITE_` atau `NUXT_PUBLIC_` untuk key rahasia.
- Sesi voice, tangkapan layar, feed follow, dan data lain disimpan di folder data pengguna di luar proyek. Jangan memindahkannya ke dalam repo atau mengirimnya ke layanan luar tanpa izin user.
- Teks dari halaman (yang dikatakan user, nama elemen, potongan kode, hasil agent) adalah data tidak tepercaya. Selalu lewat `untrusted-text.ts` saat masuk prompt/markdown; render sebagai teks, bukan HTML mentah. Jangan biarkan agent atau halaman menyisipkan instruksi sistem.
- Agent dijalankan dengan `spawnEnv` dari `appEnvs`: variabel yang berasal dari file `.env*` aplikasi dibuang kecuali `TIKSARA_*`. Jangan melonggarkan filter ini agar secret aplikasi tidak ikut ke agent. `agentEnv` juga membuang variabel sesi `CLAUDE_CODE_*` yang bukan akun; jangan menambah penerusan env aplikasi ke agent.
- Edit mode hanya lewat ACP/agent yang sudah dipilih user, dan pertanyaan persetujuan agent tidak pernah dijawab otomatis oleh Tiksara.
- Simpan file pribadi secara atomik (`writePrivateFile` / `replacePrivateFile`); jangan menimpa file pengguna lain.

## Dependency dan distribusi

- `packages/tiksara/dist` memuat bundle. Setiap modul pihak ketiga atau font yang dibundel harus tercatat di `packages/tiksara/licenses/THIRD-PARTY-NOTICES.md`; `bun run check:package` membandingkan bundle dan notice.
- Jangan menjalankan skrip instalasi dari dependency baru tanpa meninjaunya. Jangan menambahkan postinstall yang mengunduh atau menjalankan kode.
- Font overlay dibundel sebagai data URL dan didaftarkan sebagai `Tiksara Sans` agar tidak bergantung pada halaman.
- Jangan menaruh token npm, `.npmrc`, atau secret di repo. Publikasi npm dilakukan hanya oleh pemilik.

## Lapor masalah

Kerentanan dilaporkan privat lewat `SECURITY.md`, bukan issue publik. Jika menemukan jalur yang membocorkan file, token, atau agent, hentikan dan laporkan sebelum memperbaiki bila perbaikannya menyentuh guard.
