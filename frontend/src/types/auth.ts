export interface UserProfile {
  id: string;
  userId: string;
  age: number | null;
  gender: 'male' | 'female' | 'other' | null;
  heightCm: string | null;
  currentWeightKg: string | null;
  bodyFatPct: string | null;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active' | null;
}

export interface UserGoal {
  id: string;
  userId: string;
  dailyCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  targetWeightKg: string | null;
  dailyWaterMl: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  authProvider: 'local' | 'google';
  createdAt?: string;
  profile?: UserProfile | null;
  goals?: UserGoal | null;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}
