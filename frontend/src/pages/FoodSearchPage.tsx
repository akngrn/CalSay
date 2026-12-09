import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Camera, ChefHat, Clock, Heart, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CustomFoodModal } from '../components/nutrition/CustomFoodModal';
import { CustomRecipeModal } from '../components/nutrition/CustomRecipeModal';
import { FoodLogModal } from '../components/nutrition/FoodLogModal';
import { FoodPhotoScanModal } from '../components/nutrition/FoodPhotoScanModal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { apiRequest } from '../services/api';
import {
  FoodItem,
  MEAL_LABELS,
  MealType,
  PREP_LABELS,
  formatNutrient,
  getTodayIsoDate,
} from '../types/nutrition';

interface RecipeItem {
  id: string;
  name: string;
  description: string | null;
  servingsCount: number;
  totalGrams: number;
  perServing: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  ingredients: Array<{
    id: string;
    foodId: string;
    foodName: string;
    grams: number;
  }>;
}

const RECENT_STORAGE_KEY = 'calsay_recent_searches';

function useDebouncedValue<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function FoodSearchPage() {
  const [searchParams] = useSearchParams();
  const defaultMeal = (searchParams.get('meal') as MealType) || 'lunch';
  const defaultDate = searchParams.get('date') || getTodayIsoDate();

  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'search' | 'favorites' | 'recent' | 'recipes'>('search');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedFood, setSelectedFood] = useState<FoodItem | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [showPhotoModal, setShowPhotoModal] = useState(false);
  const [recipeMeal, setRecipeMeal] = useState<MealType>(defaultMeal);
  const [recipeFeedback, setRecipeFeedback] = useState<string | null>(null);
  const [recentTerms, setRecentTerms] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const debouncedQuery = useDebouncedValue(query.trim(), 450);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery]);

  useEffect(() => {
    if (debouncedQuery.length >= 2) {
      setRecentTerms((prev) => {
        const next = [debouncedQuery, ...prev.filter((t) => t !== debouncedQuery)].slice(0, 8);
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    }
  }, [debouncedQuery]);

  const searchQuery = useQuery({
    queryKey: ['foods-search', debouncedQuery, page],
    queryFn: () =>
      apiRequest<{
        items: FoodItem[];
        page: number;
        hasMore: boolean;
        externalUnavailable: boolean;
      }>(`/foods/search?q=${encodeURIComponent(debouncedQuery)}&page=${page}&pageSize=15`),
    enabled: activeTab === 'search' && debouncedQuery.length >= 2,
  });

  const favoritesQuery = useQuery({
    queryKey: ['foods-favorites'],
    queryFn: () => apiRequest<{ items: FoodItem[] }>('/foods/favorites'),
    enabled: activeTab === 'favorites',
  });

  const recipesQuery = useQuery({
    queryKey: ['recipes'],
    queryFn: () => apiRequest<{ recipes: RecipeItem[] }>('/recipes'),
    enabled: activeTab === 'recipes',
  });

  const logRecipeMutation = useMutation({
    mutationFn: (recipeId: string) =>
      apiRequest(`/recipes/${recipeId}/log`, {
        method: 'POST',
        body: JSON.stringify({
          date: defaultDate,
          mealType: recipeMeal,
          servings: 1,
        }),
      }),
    onSuccess: () => {
      setRecipeFeedback(`${MEAL_LABELS[recipeMeal]} öğününe eklendi.`);
      queryClient.invalidateQueries({ queryKey: ['diary'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });

  const deleteRecipeMutation = useMutation({
    mutationFn: (recipeId: string) =>
      apiRequest(`/recipes/${recipeId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
    },
  });

  const favMutation = useMutation({
    mutationFn: (foodId: string) =>
      apiRequest<{ isFavorite: boolean }>(`/foods/${foodId}/favorite`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['foods-search'] });
      queryClient.invalidateQueries({ queryKey: ['foods-favorites'] });
    },
  });

  const renderFoodRow = (food: FoodItem) => (
    <div
      key={food.id}
      className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm transition-colors hover:border-[var(--color-primary)]/60"
    >
      <button
        type="button"
        onClick={() => setSelectedFood(food)}
        className="min-w-0 flex-1 cursor-pointer text-left"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate font-semibold text-[var(--color-text-primary)]">
            {food.name}
          </span>
          <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
            {PREP_LABELS[food.preparationState]}
          </span>
          {food.source === 'user_custom' ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-primary-text)]">
              <Sparkles className="h-3 w-3" /> Kişisel
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-xs text-[var(--color-text-secondary)]">
          {food.brand || 'Marka belirtilmemiş'} · 100 g değerleri
        </p>
        <div className="mt-2 flex flex-wrap gap-3 text-xs tabular-nums">
          <span className="font-semibold text-[var(--color-text-primary)]">
            {formatNutrient(food.caloriesPer100g, ' kcal')}
          </span>
          <span className="text-[var(--color-protein)]">P: {formatNutrient(food.proteinPer100g, 'g')}</span>
          <span className="text-[var(--color-carbs)]">K: {formatNutrient(food.carbsPer100g, 'g')}</span>
          <span className="text-[var(--color-fat)]">Y: {formatNutrient(food.fatPer100g, 'g')}</span>
        </div>
      </button>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => favMutation.mutate(food.id)}
          className={`cursor-pointer rounded-xl p-2 transition-colors ${
            food.isFavorite
              ? 'bg-red-50 text-red-500'
              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
          }`}
          aria-label="Favorilere ekle/çıkar"
        >
          <Heart className={`h-4.5 w-4.5 ${food.isFavorite ? 'fill-current' : ''}`} />
        </button>
        <Button size="sm" onClick={() => setSelectedFood(food)}>
          <Plus className="h-4 w-4" />
          Ekle
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            Besin Arama
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
            Open Food Facts ve kişisel besin veritabanınızdan 100 g bazlı arama yapın.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setShowPhotoModal(true)}>
            <Camera className="h-4 w-4" />
            Fotoğraftan Tara
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setActiveTab('recipes');
              setShowRecipeModal(true);
            }}
          >
            <ChefHat className="h-4 w-4" />
            Öğün / Tarif Oluştur
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setShowCustomModal(true)}>
            <Plus className="h-4 w-4" />
            Özel Besin Oluştur
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[var(--color-text-secondary)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (activeTab !== 'search') setActiveTab('search');
          }}
          placeholder="Ürün adı veya marka yazın (örn. yulaf, yoğurt, Eti)..."
          className="h-12 w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] pr-4 pl-12 text-sm shadow-sm focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'search', label: 'Arama Sonuçları' },
          { id: 'recent', label: 'Son Arananlar' },
          { id: 'favorites', label: 'Favoriler' },
          { id: 'recipes', label: 'Tariflerim' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[var(--color-primary)] text-white'
                : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {activeTab === 'search' ? (
        <div className="space-y-3">
          {searchQuery.data?.externalUnavailable ? (
            <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertCircle className="h-4.5 w-4.5 shrink-0" />
              <span>
                Open Food Facts servisine şu anda ulaşılamıyor; yerel önbellekteki kayıtlar gösteriliyor.
              </span>
            </div>
          ) : null}

          {debouncedQuery.length < 2 ? (
            <Card>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Aramaya başlamak için en az 2 karakter yazın.
              </p>
            </Card>
          ) : searchQuery.isLoading ? (
            <Card>
              <p className="text-sm text-[var(--color-text-secondary)]">Besinler aranıyor...</p>
            </Card>
          ) : searchQuery.data?.items.length === 0 ? (
            <Card>
              <p className="text-sm text-[var(--color-text-secondary)]">
                “{debouncedQuery}” için sonuç bulunamadı.
              </p>
            </Card>
          ) : (
            <>
              <div className="space-y-3">
                {searchQuery.data?.items.map(renderFoodRow)}
              </div>
              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Önceki Sayfa
                </Button>
                <span className="text-xs text-[var(--color-text-secondary)]">Sayfa {page}</span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!searchQuery.data?.hasMore}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Sonraki Sayfa
                </Button>
              </div>
            </>
          )}
        </div>
      ) : null}

      {activeTab === 'recent' ? (
        <Card>
          {recentTerms.length === 0 ? (
            <p className="text-sm text-[var(--color-text-secondary)]">Henüz son aramanız yok.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {recentTerms.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    setActiveTab('search');
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-sm hover:border-[var(--color-primary)]"
                >
                  <Clock className="h-3.5 w-3.5 text-[var(--color-text-secondary)]" />
                  {term}
                </button>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {activeTab === 'favorites' ? (
        <div className="space-y-3">
          {favoritesQuery.isLoading ? (
            <Card>
              <p className="text-sm text-[var(--color-text-secondary)]">Favoriler yükleniyor...</p>
            </Card>
          ) : favoritesQuery.data?.items.length === 0 ? (
            <Card>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Henüz favori besin eklemediniz.
              </p>
            </Card>
          ) : (
            favoritesQuery.data?.items.map(renderFoodRow)
          )}
        </div>
      ) : null}

      {activeTab === 'recipes' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Eklenecek Öğün:
              </span>
              {(Object.keys(MEAL_LABELS) as MealType[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRecipeMeal(m)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    recipeMeal === m
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary-text)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-muted)]'
                  }`}
                >
                  {MEAL_LABELS[m]}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => setShowRecipeModal(true)}>
              <Plus className="h-4 w-4" />
              Yeni Tarif
            </Button>
          </div>

          {recipeFeedback ? (
            <div className="flex items-center justify-between rounded-2xl border border-[var(--color-primary)]/30 bg-[var(--color-primary-soft)] px-4 py-2.5 text-sm text-[var(--color-primary-text)]">
              <span>{recipeFeedback}</span>
              <button
                type="button"
                onClick={() => setRecipeFeedback(null)}
                className="cursor-pointer font-semibold hover:underline"
              >
                Kapat
              </button>
            </div>
          ) : null}

          {recipesQuery.isLoading ? (
            <Card>
              <p className="text-sm text-[var(--color-text-secondary)]">Tarifler yükleniyor...</p>
            </Card>
          ) : !recipesQuery.data?.recipes.length ? (
            <Card>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Henüz kayıtlı öğün/tarifiniz yok. “Yeni Tarif” ile sık yediğiniz kombinasyonları kaydedebilirsiniz.
              </p>
            </Card>
          ) : (
            recipesQuery.data.recipes.map((recipe) => (
              <div
                key={recipe.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold text-[var(--color-text-primary)]">
                      {recipe.name}
                    </span>
                    <span className="rounded-md bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-text-secondary)]">
                      1 porsiyon
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--color-text-secondary)]">
                    {recipe.ingredients.map((i) => `${i.foodName} (${i.grams}g)`).join(' · ')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs tabular-nums">
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {Math.round(recipe.perServing.calories)} kcal
                    </span>
                    <span className="text-[var(--color-protein)]">
                      P: {formatNutrient(recipe.perServing.protein, 'g')}
                    </span>
                    <span className="text-[var(--color-carbs)]">
                      K: {formatNutrient(recipe.perServing.carbs, 'g')}
                    </span>
                    <span className="text-[var(--color-fat)]">
                      Y: {formatNutrient(recipe.perServing.fat, 'g')}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => deleteRecipeMutation.mutate(recipe.id)}
                    className="cursor-pointer rounded-xl p-2 text-[var(--color-text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                    title="Tarifi sil"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <Button
                    size="sm"
                    isLoading={logRecipeMutation.isPending}
                    onClick={() => logRecipeMutation.mutate(recipe.id)}
                  >
                    <Plus className="h-4 w-4" />
                    Ekle
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {selectedFood ? (
        <FoodLogModal
          food={selectedFood}
          defaultMealType={defaultMeal}
          defaultDate={defaultDate}
          onClose={() => setSelectedFood(null)}
        />
      ) : null}

      {showCustomModal ? (
        <CustomFoodModal
          onClose={() => setShowCustomModal(false)}
          onCreated={(food) => setSelectedFood(food)}
        />
      ) : null}

      {showRecipeModal ? (
        <CustomRecipeModal onClose={() => setShowRecipeModal(false)} />
      ) : null}

      {showPhotoModal ? (
        <FoodPhotoScanModal
          defaultMeal={defaultMeal}
          defaultDate={defaultDate}
          onClose={() => setShowPhotoModal(false)}
          onSearchFood={(foodName) => {
            setQuery(foodName);
            setActiveTab('search');
          }}
        />
      ) : null}
    </div>
  );
}
