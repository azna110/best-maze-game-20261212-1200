# 🏮 Labirin Lentera

![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/azna110/best-maze-game-20261212-1200/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/azna110/best-maze-game-20261212-1200/reward.svg)

Bawa lenteramu menembus labirin yang berubah setiap level. Kumpulkan kunci,
buka pintu terkunci, hindari duri — dan temukan gerbang hijau sebelum minyak
lenteramu meredup. Lima level prosedural, makin besar, makin gelap, makin
banyak jebakan.

## Cara main

- **Tujuan:** capai gerbang hijau (EXIT) di ujung labirin sebelum waktu habis.
- **Kunci (🔑):** tersembunyi di ujung buntu yang jauh. Setiap pintu ungu
  terkunci memakan 1 kunci untuk dibuka — dan pintu itu menjaga koridor yang
  harus kau lewati, jadi kunci tidak pernah opsional.
- **Duri (🔺):** tumbuh di luar rute benar. Menginjaknya menambah **+5 detik**
  — salah belok ada harganya.
- **Minyak lentera (🛢):** cahayamu menyusut seiring waktu. Ambil minyak
  untuk mengembalikan radius cahaya; dalam gelap kau hanya melihat sekitarmu.
- **Dinding retak (┄):** jalan pintas rahasia. Dekati dinding retak dan ia
  berbisik terbuka — memotong rute panjang.
- **Peta:** minimap di kanan terisi seiring kau menjelajah; area yang belum
  dilewati tetap gelap (fog of war).
- **Skor:** makin cepat dan makin sedikit langkah, makin besar skor level.
  Duri mengurangi skor.

## Kontrol

| Aksi | Kontrol |
| --- | --- |
| Bergerak | WASD / tombol panah (tahan untuk jalan terus) |
| Berjalan ke petak | Klik petak di maze (rute terpendek otomatis) |
| Mulai / lanjut level | Enter atau klik tombol besar |
| Ulang dari level 1 | R |
| Suara on/off | M atau tombol 🔊 di HUD |

## Suara

Semua suara disintesis dengan WebAudio (langkah, kunci, pintu, duri, minyak,
menang, kalah) — tanpa file audio eksternal.

## Main lokal

```sh
node serve.ts
# buka http://localhost:8080 di desktop Chrome
```

## Screenshot deterministik

Empat state tetap untuk screenshot, semua dengan `seed` yang sama:

- `?shot=start&seed=7` — layar judul di atas maze
- `?shot=play&seed=7` — tengah permainan: minimap sebagian terisi, HUD jalan
- `?shot=near-exit&seed=7` — di depan gerbang, kunci lengkap, peta hampir penuh
- `?shot=win&seed=7` — layar menang dengan waktu, langkah, dan skor

## Struktur source

- `game/src/config.js` — layout, palet, dan tuning tiap level
- `game/src/rng.js` — PRNG ber-seed (mulberry32) agar maze deterministik
- `game/src/maze.js` — generator maze (recursive backtracker), kunci, pintu,
  duri, minyak, jalan rahasia, dan pencarian rute (BFS)
- `game/src/game.js` — state dan aturan main (timer, langkah, kunci, minyak)
- `game/src/render.js` — semua gambar: maze, kabut, minimap, HUD, layar
- `game/src/input.js` — keyboard + klik mouse
- `game/src/audio.js` — efek suara WebAudio
- `game/src/main.js` — bootstrap dan game loop
- `main.ts` — menyalin `game/` + `screenshots/` ke `/output` dan menulis
  `dossier.json` (Node stdlib saja)

Game ini 100% file statis tanpa build step dan tanpa request network apa pun.
