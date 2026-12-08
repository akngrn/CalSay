# CalSay – Full Stack Beslenme ve Kalori Takip Uygulaması

Modern, hızlı, reklamsız, çoklu kullanıcı izole yapıda çalışan ve PWA desteği sunan kişisel beslenme, makro, barkod ve vücut gelişimi takip uygulaması.

## Özellikler

- **Dashboard:** Günlük kalori halkası (Hedef / Alınan / Yakılan / Kalan), makro barları (Protein, Karbonhidrat, Yağ), günlük öğün özeti, hızlı su & egzersiz ekleme, güncel kilo ve son 7 günün kalori grafiği.
- **Besin Arama:** Türkçe karakter duyarsız arama, Open Food Facts API v2/search entegrasyonu, PostgreSQL önbellekleme, 100 g bazlı değerler, son arananlar, favoriler ve kişisel besin oluşturma.
- **Barkod Tarama:** `@zxing/browser` ile cihaz kamerasından barkod okuma, kamera olmadığında manuel barkod sorgulama ve ürün bulunamadığında kişisel veritabanına kaydetme.
- **Beslenme Günlüğü:** Kahvaltı, Öğle Yemeği, Akşam Yemeği ve Atıştırmalık öğünleri; tüketim anı snapshot koruması, gramaj düzenleme, silme, dünden kopyalama ve bugüne tekrar ekleme.
- **İlerlemem & Raporlar:** Başlangıç/güncel/hedef kilo takibi, vücut ölçümleri (bel, kalça, göğüs, yağ %), zaman aralıklı grafikler, günlük/haftalık ortalamalar ve hedef tutarlılığı.
- **Profil & Hesaplama Motoru:** Mifflin-St Jeor BMR & TDEE tahmini, güvenli minimum kalori kontrolü, düzenlenebilir makro ve su hedefleri.

## Teknoloji Yığını

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Recharts, Lucide Icons, ZXing
- **Backend:** Node.js, Express.js, TypeScript, Prisma ORM, PostgreSQL 16, Zod, JWT (`HttpOnly` Cookie)
- **Harici Veri:** [Open Food Facts](https://world.openfoodfacts.org/) (Önbellekli & Provider soyutlamalı)
- **Altyapı:** Docker Compose, PWA

## Kurulum ve Çalıştırma

### 1. Ortam Değişkenleri
```bash
cp .env.example .env
```
`backend/.env` ve `frontend/.env` dosyalarını ihtiyacınıza göre düzenleyin.

### 2. Veritabanını Başlatma (Docker Compose)
```bash
docker compose up -d
```

### 3. Backend Kurulumu ve Migration
```bash
cd backend
npm install
npx prisma migrate dev
npm run dev
```

### 4. Frontend Kurulumu
```bash
cd frontend
npm install
npm run dev
```

Uygulama varsayılan olarak `http://localhost:5173`, API ise `http://localhost:4000` adresinde çalışır.

## Testler ve Derleme

```bash
# Backend birim testleri ve TypeScript derlemesi
cd backend
npm test
npm run build

# Frontend TypeScript ve Vite üretim derlemesi
cd ../frontend
npm run build
```

## Veri Kaynağı Atfı

Paketli ürün ve barkod verileri [Open Food Facts](https://world.openfoodfacts.org/) açık veritabanından sağlanmaktadır (ODbL lisansı).
