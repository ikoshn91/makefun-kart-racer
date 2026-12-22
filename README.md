# KART PANTAI 🏖️🏎️

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ikoshn91/makefun-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ikoshn91/makefun-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Kart racer 2D top-down cerah di pantai tropis: 8 kart warna-warni, 3 lap,
drift berasap, item comeback, dan jalan pintas papan kayu menyeberangi kolam.
Dibuat untuk kompetisi **make.fun** — tanpa aset eksternal, semua digambar
dengan kode canvas 2D dan suara sintetis WebAudio.

## Cara main

```bash
node serve.ts          # lalu buka http://localhost:8077/
```

Atau buka `game/index.html` lewat server statis apa pun.
Build paket output + dossier: `node main.ts out`

## Kontrol

| Tombol | Aksi |
| --- | --- |
| W / ↑ | Gas |
| S / ↓ | Rem & mundur |
| A D / ← → | Belok |
| Shift / Spasi | Drift (lepas untuk mini-boost) |
| E / Enter | Pakai item |
| P | Jeda |
| R | Ulang balapan |
| M | Suara on/off |
| Mouse | Klik tombol menu; tahan klik = gas |

## Fitur

- Trek pantai tropis dilihat dari atas: laut turquoise, pasir, palem, payung
  pantai, penonton ramai, banner, bendera segitiga, gazebo, dan tenda.
- 8 pembalap (kamu + 7 AI) dengan warna, helm, dan nomor berbeda; grid start
  checkered dan lampu start 3-2-1-GO.
- Balapan 3 lap dengan posisi live 1/8–8/8, lap counter, timer, lap terbaik,
  klasemen, dan minimap.
- Drift berniat: asap, bekas ban, muatan drift, mini-boost saat dilepas.
- Boost pad panah oranye menyala di trek (termasuk di jalan pintas).
- Item box biru bertanda "?" dengan peluang comeback — posisi belakang
  mendapat item lebih kuat:
  - **TURBO** — ledakan kecepatan
  - **KELAPA** — proyektil lurus yang memantul; kena = spin sekali
  - **PISANG** — jebakan di belakang; kena = spin
  - **BINTANG LAUT** — kebal + ngebut, menabrak lawan membuatnya spin
  - **PETIR KECIL** — semua lawan melambat sesaat
- AI mengikuti racing line, drift di tikungan, menghindari pisang, memakai
  item, rubber-banding ringan, dan sebagian berani mengambil jalan pintas.
- Jalan pintas papan kayu memotong tikungan kanan atas menyeberangi kolam —
  lebih sempit dan berisiko, tetapi menghemat waktu.
- Pasir/rumput memperlambat, tepi trek memantul lembut, kart saling dorong.
- Tiga tingkat kesulitan lawan: SANTAI, CEPAT, GILA.
- Suara mesin, pickup, boost, hit, countdown, dan fanfare (WebAudio).
- Preset screenshot deterministik: `?shot=cover|race|item|finish`.

## Struktur

- `game/src/config.js` — konstanta, palet, daftar pembalap
- `game/src/track.js` — spline trek, shortcut, permukaan, progres
- `game/src/kart.js` — fisika kart + gambar kart top-down
- `game/src/ai.js` — pengemudi AI
- `game/src/items.js` — item box, boost pad, lima item
- `game/src/render.js` — pra-render dunia pantai + partikel
- `game/src/hud.js` — logo, panel LAP/POS, minimap, menu, panel finish
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — suara sintetis WebAudio
- `game/src/shots.js` — grid start + preset screenshot
- `game/src/main.js` — loop balapan, lap/posisi, kamera
- `main.ts` — packaging output + `dossier.json`
- `serve.ts` — server statis lokal

Kredit: dibuat dengan bantuan agen AI untuk make.fun.
