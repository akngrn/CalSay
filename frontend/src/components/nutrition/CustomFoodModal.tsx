import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../../services/api';
import { FoodItem, PreparationState } from '../../types/nutrition';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface CustomFoodModalProps {
  defaultBarcode?: string;
  onClose: () => void;
  onCreated?: (food: FoodItem) => void;
}

export function CustomFoodModal({
  defaultBarcode = '',
  onClose,
  onCreated,
}: CustomFoodModalProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [barcode, setBarcode] = useState(defaultBarcode);
  const [prep, setPrep] = useState<PreparationState>('prepared');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [servingLabel, setServingLabel] = useState('');
  const [servingGrams, setServingGrams] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      apiRequest<{ food: FoodItem }>('/foods/custom', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          brand: brand.trim() || null,
          barcode: barcode.trim() || null,
          preparationState: prep,
          caloriesPer100g: calories !== '' ? Number(calories) : null,
          proteinPer100g: protein !== '' ? Number(protein) : null,
          carbsPer100g: carbs !== '' ? Number(carbs) : null,
          fatPer100g: fat !== '' ? Number(fat) : null,
          servingLabel: servingLabel.trim() || null,
          servingGrams: servingGrams !== '' ? Number(servingGrams) : null,
        }),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['foods-search'] });
      onCreated?.(res.food);
      onClose();
    },
    onError: (err: Error) => {
      setError(err.message || 'Ürün kaydedilemedi.');
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--color-surface)] p-6 shadow-xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold">Kişisel Ürün Oluştur</h3>
            <p className="text-xs text-[var(--color-text-secondary)]">
              100 g bazlı besin değerlerini girin (bilinmeyen alanları boş bırakabilirsiniz).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error ? (
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            mutation.mutate();
          }}
          className="space-y-3"
        >
          <Input
            label="Ürün Adı"
            placeholder="Örn. Ev Yapımı Granola"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Marka (İsteğe bağlı)"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
            <Input
              label="Barkod (İsteğe bağlı)"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium">Hazırlanma Durumu</label>
            <select
              value={prep}
              onChange={(e) => setPrep(e.target.value as PreparationState)}
              className="h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
            >
              <option value="raw">Çiğ</option>
              <option value="cooked">Pişmiş</option>
              <option value="prepared">Hazır / Paketli</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Input
              label="Kalori (100g)"
              type="number"
              step="0.1"
              min="0"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
            />
            <Input
              label="Protein (g)"
              type="number"
              step="0.1"
              min="0"
              value={protein}
              onChange={(e) => setProtein(e.target.value)}
            />
            <Input
              label="Karb (g)"
              type="number"
              step="0.1"
              min="0"
              value={carbs}
              onChange={(e) => setCarbs(e.target.value)}
            />
            <Input
              label="Yağ (g)"
              type="number"
              step="0.1"
              min="0"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Porsiyon Adı (Örn. 1 Paket)"
              value={servingLabel}
              onChange={(e) => setServingLabel(e.target.value)}
            />
            <Input
              label="Porsiyon Gramajı (g)"
              type="number"
              step="0.5"
              min="1"
              value={servingGrams}
              onChange={(e) => setServingGrams(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              İptal
            </Button>
            <Button type="submit" isLoading={mutation.isPending}>
              Kaydet
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
