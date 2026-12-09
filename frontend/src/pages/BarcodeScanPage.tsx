import { BrowserMultiFormatReader, IScannerControls } from '@zxing/browser';
import { AlertTriangle, Camera, CameraOff, Plus, ScanBarcode, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CustomFoodModal } from '../components/nutrition/CustomFoodModal';
import { FoodLogModal } from '../components/nutrition/FoodLogModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { apiRequest } from '../services/api';
import { FoodItem, formatNutrient } from '../types/nutrition';

export function BarcodeScanPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchedBarcode, setSearchedBarcode] = useState<string | null>(null);
  const [foundFood, setFoundFood] = useState<FoodItem | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [externalUnavailable, setExternalUnavailable] = useState(false);

  const [showLogModal, setShowLogModal] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);

  const stopCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setIsScanning(false);
  };

  useEffect(() => {
    return () => {
      if (controlsRef.current) {
        controlsRef.current.stop();
      }
    };
  }, []);

  const lookupBarcode = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setIsSearching(true);
    setSearchedBarcode(clean);
    setFoundFood(null);
    setNotFound(false);
    setExternalUnavailable(false);

    try {
      const res = await apiRequest<{
        food: FoodItem | null;
        externalUnavailable: boolean;
      }>(`/foods/barcode/${encodeURIComponent(clean)}`);

      setExternalUnavailable(res.externalUnavailable);
      if (res.food) {
        setFoundFood(res.food);
      } else {
        setNotFound(true);
      }
    } catch {
      setNotFound(true);
    } finally {
      setIsSearching(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Tarayıcınız kamera erişimini desteklemiyor veya güvenli bağlantı (HTTPS) gerekiyor. Aşağıdan manuel barkod girebilirsiniz.',
      );
      return;
    }

    try {
      setIsScanning(true);
      const reader = new BrowserMultiFormatReader();
      const videoEl = videoRef.current;
      if (!videoEl) return;

      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoEl,
        (result) => {
          if (result) {
            const text = result.getText();
            stopCamera();
            setManualBarcode(text);
            lookupBarcode(text);
          }
        },
      );
      controlsRef.current = controls;
    } catch {
      setIsScanning(false);
      setCameraError(
        'Kamera izni verilmedi veya cihaz kamerası başlatılamadı. Barkod numarasını manuel olarak girebilirsiniz.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
          Barkod Tarama
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
          Paketli ürünlerin barkodunu kamerayla okutun veya barkod numarasını manuel girin.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Camera Card */}
        <Card className="lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ScanBarcode className="h-5 w-5 text-[var(--color-primary)]" />
              <h2 className="text-base font-bold">Kamera Tarayıcı</h2>
            </div>
            {isScanning ? (
              <Button variant="danger" size="sm" onClick={stopCamera}>
                <CameraOff className="h-4 w-4" />
                Durdur
              </Button>
            ) : (
              <Button size="sm" onClick={startCamera}>
                <Camera className="h-4 w-4" />
                Kamerayı Başlat
              </Button>
            )}
          </div>

          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-900 text-white">
            <video
              ref={videoRef}
              className={`h-full w-full object-cover ${isScanning ? 'block' : 'hidden'}`}
              muted
              playsInline
            />
            {!isScanning ? (
              <div className="flex flex-col items-center gap-2 p-6 text-center">
                <Camera className="h-10 w-10 text-slate-400" />
                <p className="text-sm text-slate-300">
                  Barkod okutmak için “Kamerayı Başlat” butonuna tıklayın.
                </p>
              </div>
            ) : (
              <div className="pointer-events-none absolute inset-x-10 top-1/2 h-0.5 -translate-y-1/2 bg-green-400/80 shadow-[0_0_8px_#22c55e]" />
            )}
          </div>

          {cameraError ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0" />
              <span>{cameraError}</span>
            </div>
          ) : null}
        </Card>

        {/* Manual Entry & Result Card */}
        <div className="space-y-6 lg:col-span-6">
          <Card>
            <h2 className="mb-3 text-base font-bold">Manuel Barkod Sorgula</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookupBarcode(manualBarcode);
              }}
              className="flex gap-2"
            >
              <div className="flex-1">
                <Input
                  placeholder="Örn. 3017624010701"
                  value={manualBarcode}
                  onChange={(e) => setManualBarcode(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" isLoading={isSearching}>
                <Search className="h-4 w-4" />
                Ara
              </Button>
            </form>
          </Card>

          {externalUnavailable ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Open Food Facts servisine şu anda ulaşılamıyor. Yerel veritabanında kayıtlı değilse
              manuel ürün oluşturabilirsiniz.
            </div>
          ) : null}

          {foundFood ? (
            <Card>
              <span className="inline-flex rounded-lg bg-[var(--color-primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-primary-text)]">
                Ürün Bulundu ({searchedBarcode})
              </span>
              <h3 className="mt-3 text-lg font-bold">{foundFood.name}</h3>
              {foundFood.brand ? (
                <p className="text-sm text-[var(--color-text-secondary)]">{foundFood.brand}</p>
              ) : null}

              <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-[var(--color-bg)] p-3 text-center text-xs tabular-nums">
                <div>
                  <p className="text-[var(--color-text-secondary)]">Kalori</p>
                  <p className="mt-0.5 font-bold">{formatNutrient(foundFood.caloriesPer100g)}</p>
                </div>
                <div>
                  <p className="text-[var(--color-protein)]">Protein</p>
                  <p className="mt-0.5 font-bold">{formatNutrient(foundFood.proteinPer100g, 'g')}</p>
                </div>
                <div>
                  <p className="text-[var(--color-carbs)]">Karb</p>
                  <p className="mt-0.5 font-bold">{formatNutrient(foundFood.carbsPer100g, 'g')}</p>
                </div>
                <div>
                  <p className="text-[var(--color-fat)]">Yağ</p>
                  <p className="mt-0.5 font-bold">{formatNutrient(foundFood.fatPer100g, 'g')}</p>
                </div>
              </div>

              <Button className="mt-4 w-full" onClick={() => setShowLogModal(true)}>
                <Plus className="h-4 w-4" />
                Gramaj Seç ve Öğüne Ekle
              </Button>
            </Card>
          ) : null}

          {notFound ? (
            <Card>
              <h3 className="text-base font-bold">Ürün Bulunamadı</h3>
              <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                <strong>{searchedBarcode}</strong> barkodlu ürün veritabanında bulunamadı.
                Kişisel veritabanınıza ekleyip hemen günlüğünüze kaydedebilirsiniz.
              </p>
              <Button className="mt-4" onClick={() => setShowCustomModal(true)}>
                <Plus className="h-4 w-4" />
                Manuel Ürün Oluştur
              </Button>
            </Card>
          ) : null}
        </div>
      </div>

      {showLogModal && foundFood ? (
        <FoodLogModal food={foundFood} onClose={() => setShowLogModal(false)} />
      ) : null}

      {showCustomModal ? (
        <CustomFoodModal
          defaultBarcode={searchedBarcode || manualBarcode}
          onClose={() => setShowCustomModal(false)}
          onCreated={(created) => {
            setNotFound(false);
            setFoundFood(created);
            setShowLogModal(true);
          }}
        />
      ) : null}
    </div>
  );
}
