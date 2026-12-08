export type Sex = "m" | "w";
export type Slot = "fruehstueck" | "mittag" | "abend" | "snack";
export type Source = "foto" | "text" | "favorit" | "hand";

export type Settings = {
  owner: string;
  sex: Sex;
  birth_year: number;
  height_cm: number;
  start_weight: number;
  start_day: string;
  target_weight: number;
  activity: number;
  pace: number; // kg pro Woche
  kcal_override: number | null;
  protein_override: number | null;
  updated_at?: string;
};

export type Weight = { owner: string; day: string; kg: number; updated_at?: string };

export type Nutrients = { kcal: number; protein: number; carbs: number; fat: number };
export type FoodItem = Nutrients & { name: string; amount: string };

export type Meal = Nutrients & {
  id: string;
  owner: string;
  day: string;
  slot: Slot;
  title: string;
  items: FoodItem[];
  source: Source;
  created_at: string;
  updated_at?: string;
};

export type Favorite = Nutrients & {
  id: string;
  owner: string;
  title: string;
  slot: Slot | null;
  items: FoodItem[];
  uses: number;
  created_at: string;
  updated_at?: string;
};


/* ---------- Etappe 2: Gesundheitswerte ---------- */
export type Daily = {
  owner: string;
  day: string;
  water_ml: number;
  steps: number | null;
  sleep_hours: number | null;
  sleep_quality: number | null;
  updated_at?: string;
};

export type MeasureKind = "bp" | "glucose" | "waist" | "belly" | "hip" | "bodyfat";
export type Measurement = {
  id: string;
  owner: string;
  kind: MeasureKind;
  day: string;
  time: string; // "HH:MM"
  v1: number;
  v2: number | null;
  v3: number | null;
  tag: string;
  note: string;
  created_at: string;
  updated_at?: string;
};

export type Lab = {
  id: string;
  owner: string;
  day: string;
  name: string;
  value: number;
  unit: string;
  note: string;
  created_at: string;
  updated_at?: string;
};

/* ---------- Etappe 3: Erinnerungen ---------- */
export type ReminderItem = { key: string; enabled: boolean; time: string };
export type ReminderSettings = { owner: string; items: ReminderItem[]; tz: string; updated_at?: string };

/* ---------- Dranbleiben: Tagesampel und Modus ---------- */
export type Rating = "gut" | "okay" | "viel";
export type DayRating = { owner: string; day: string; rating: Rating; updated_at?: string };
export type Mode = "genau" | "leicht";
export type Prefs = { owner: string; mode: Mode; updated_at?: string };

export type Tables = { settings: Settings; weights: Weight; meals: Meal; favorites: Favorite; daily: Daily; measurements: Measurement; labs: Lab; reminder_settings: ReminderSettings; day_ratings: DayRating; prefs: Prefs };
export type TableName = keyof Tables;
