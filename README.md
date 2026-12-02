# Metin & Drakensang — 3D İzometrik Aksiyon RPG (Web MVP)

Three.js ve Vite ile geliştirilmiş tek oyunculu, 3D izometrik aksiyon RPG prototipi.

## Özellikler
- **45° İzometrik Kamera + Zoom:** Mouse tekerleği ile yakınlaşma/uzaklaşma.
- **Harita & Mini Harita:** Güvenli Şehir (Demirci NPC, yaratıklar giremez) ve Farm Alanı (2 Metin Taşı, 6 İskelet). Sağ üstte canlı 2D Mini Harita.
- **Hareket & Savaş:** `WASD` veya Sol Tık ile yürüme, düşmana tıklayıp otomatik saldırma, uçuşan hasar rakamları.
- **Savaşçı Skilleri:**
  - `Sol Tık`: Düz Vuruş
  - `1`: **Hava Kılıcı** (15 sn +%40 Saldırı Gücü, parlayan turkuaz kılıç)
  - `2`: **Kılıç Çevirme** (3.5m AoE alan hasarı)
  - `3`: **Hamle** (Hedefe atılma + 1.5 sn sersemletme)
- **Farm & Loot:** Metin taşları %75 / %50 / %25 HP'de iskelet çağırır, kırılınca `+0 Savaş Kılıcı` ve `Altın` düşürür (30 sn respawn). İskeletler 7m menzilde kovalar, %60 ihtimalle `Basma Kağıdı` ve `Altın` düşürür (15 sn respawn). `Z` / `E` veya tıklama ile toplanır.
- **Envanter (`I`) & Demirci (`+0` → `+9`):** Kılıç kuşanma ve Demirci'de yükseltme (+0→+3 %100, +4→+6 %70, +7→+9 %40; başarısızlıkta yanmaz, 1 seviye düşer). `+7/+8/+9` kılıçlarda artan parlama aurası.

## Çalıştırma
```bash
npm install
npm run dev
```
