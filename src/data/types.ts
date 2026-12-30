// Datamodellen. Hver type svarer til én tabel i supabase/schema.sql,
// så det lokale lager kan skiftes ud med Supabase uden at ændre felterne.

export type Role = 'trainer' | 'client'

export interface Profile {
  id: string
  role: Role
  name: string
  email: string
  phone: string
  /** Profilbillede (sti eller URL). Bliver til avatar_url i Supabase. */
  photo?: string
  createdAt: string
}

export type Experience = 'Ny til styrketræning' | 'Lidt erfaring' | 'Erfaren'

export interface Intake {
  clientId: string
  goals: string[]
  /** Hvad kunden vil kunne om 3 måneder, med egne ord */
  goalText: string
  /** Hvad har gjort det svært at holde fast før */
  obstacles: string
  daysPerWeek: number
  sessionMinutes: number
  experience: Experience
  trainingPlaces: string[]
  hasInjury: boolean
  injuryAreas: string[]
  injuries: string
  consentData: boolean
  /** Hvornår kunden accepterede handelsbetingelser og privatlivspolitik */
  termsAcceptedAt?: string
  consentHealth: boolean
  /** Pakke, kunden valgte ved tilmelding, eller som træneren har sat */
  packageId?: string
  /** Træneren har registreret betaling uden om Stripe (fx kontant eller MobilePay) til og med denne dato */
  manualPaidUntil?: string
  createdAt: string
}

export const MUSCLE_GROUPS = [
  'Bryst',
  'Ryg',
  'Skuldre',
  'Arme',
  'Ben',
  'Baller og hofter',
  'Core',
  'Kondition',
  'Udstrækning',
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

/** Øvelse fra det fælles bibliotek (Workout Guide + free-exercise-db) */
export interface LibraryExercise {
  id: string
  /** Navn på tegningen i public/ex */
  slug: string
  name: string
  group: MuscleGroup
  /** Primær muskel på dansk, fx "Forlår" */
  muscle: string
  secondary: string[]
  /** Muskler til kropsfiguren (react-body-highlighter) */
  body: string[]
  bodySecondary: string[]
  equipment: string
  type: string
  level: string
  /** Trin-for-trin-instruktion (engelsk) */
  steps: string[]
}

export interface Exercise extends Partial<Omit<LibraryExercise, 'id' | 'name' | 'group' | 'equipment'>> {
  id: string
  name: string
  group: MuscleGroup
  equipment: string
  /** Trænerens eget videolink */
  videoUrl: string
  /** Video, træneren har uploadet (offentlig adresse i Supabase Storage) */
  videoFile?: string
  /** Trænerens egne teknik-noter */
  notes: string
}

export interface ProgramItem {
  id: string
  exerciseId: string
  sets: number
  reps: string
  load: string
  restSec: number
  note: string
}

export interface ProgramDay {
  id: string
  name: string
  items: ProgramItem[]
}

export interface Program {
  id: string
  name: string
  description: string
  isTemplate: boolean
  clientId: string | null
  fromTemplateId: string | null
  weeks: number
  progression: string
  days: ProgramDay[]
  active: boolean
  /** Kladde: kunden kan ikke se programmet, før træneren giver adgang */
  draft?: boolean
  /** Ændringer til et program, kunden allerede kan se. Id'et er programmet, de hører til. Altid en kladde, til træneren udgiver dem. */
  editOf?: string
  createdAt: string
  updatedAt: string
}

export interface FoodItem {
  id: string
  food: string
  /** Mængde i enheden unit (gram eller ml) */
  grams: number | null
  unit?: 'g' | 'ml'
  kcal: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
}

export interface Meal {
  id: string
  name: string
  /** Fx "07.00" */
  time?: string
  /** Note eller forslag til måltidet */
  text: string
  items?: FoodItem[]
}

export interface NutritionPlan {
  clientId: string
  calories: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  guidance: string
  meals: Meal[]
  /** Kladde: kunden kan ikke se kostplanen, før træneren giver adgang */
  draft?: boolean
  updatedAt: string
}

export interface Goal {
  id: string
  clientId: string
  title: string
  target: string
  deadline: string
  done: boolean
  createdAt: string
  /** Sat på delmål: id for det langsigtede mål, delmålet hører under */
  parentId?: string
  /** 'short' = kortsigtet mål. Mål uden parentId og uden term er langsigtede */
  term?: 'short' | 'long'
}

export interface Note {
  id: string
  clientId: string
  text: string
  shared: boolean
  createdAt: string
}

/** Ugedag: 1 = mandag … 7 = søndag. Tider som "HH:MM". */
export interface AvailabilityWindow {
  id: string
  weekday: number
  start: string
  end: string
}

export type BookingKind = 'Opstartsmøde' | 'Træning' | 'Opfølgning' | 'Videokald'

export interface Booking {
  id: string
  clientId: string
  start: string
  minutes: number
  kind: BookingKind
  status: 'booket' | 'aflyst'
  note: string
  /** Ekstra møde: prisen i kroner, som kunden sagde ja til. Se extraPrice() i data/api.ts */
  price?: number
  /** Hvor mange møder om måneden der var med, da kunden sagde ja til prisen */
  included?: number
  createdAt: string
}

export interface Message {
  id: string
  clientId: string
  from: Role
  text: string
  createdAt: string
  readByTrainer: boolean
  readByClient: boolean
  /** Svar på en bestemt besked (dens id) */
  replyTo?: string | null
  /** Billede som data-URL, gjort mindre i browseren før det sendes */
  image?: string | null
  /** Én emoji pr. person */
  reactions?: Partial<Record<Role, string>>
}

/** Ét logget sæt. weight er kg pr. stang/håndvægt, reps er gentagelser eller sekunder ved tidsøvelser. */
export interface LoggedSet {
  itemId: string
  exerciseId: string
  setNo: number
  weight: number | null
  reps: number | null
  done: boolean
}

export interface WorkoutLog {
  id: string
  clientId: string
  programId: string
  dayId: string
  dayName: string
  startedAt: string
  finishedAt: string | null
  sets: LoggedSet[]
  comment: string
  /** Kundens dagsform før passet, 1-5 */
  readiness?: Readiness
  /** Trænerens feedback på passet */
  feedback?: { text: string; createdAt: string; read: boolean }
}

export interface Readiness {
  sleep: number
  energy: number
  soreness: number
}

/** Trænerens egen profil, som vises på "Om mig" */
export interface TrainerProfile {
  photo: string
  title: string
  quote: string
  bio: string
  specialties: string[]
  education: string[]
  yearsExperience: number | null
  instagram: string
  /** Fast link til videokald, fx Google Meet, Zoom eller Teams */
  videoLink: string
}

export interface Settings {
  slotMinutes: number
  /** Sat, når træneren selv har gemt sine tider. Uden den gælder standardlængden */
  lengthChosen?: boolean
  bookAheadWeeks: number
  minNoticeHours: number
}

export interface PricePackage {
  id: string
  name: string
  /** Kroner pr. måned inkl. moms */
  price: number | null
  /** Månedlig betaling (standard) eller én samlet betaling for hele forløbet */
  billing?: 'monthly' | 'once'
  /** Forløbets længde i uger ved engangsbetaling */
  weeks?: number | null
  description: string
  features: string[]
  active: boolean
}

export interface MeetingPricing {
  /** Møder pr. kalendermåned, som er med i forløbet */
  includedPerMonth: number
  /** Kroner i timen for møder derudover. null = ekstra møder koster ikke noget */
  hourRate: number | null
}

export interface Pricing {
  /** Vis pakker og priser på den offentlige side */
  showOnSite: boolean
  /** Kunder kan betale i appen (kræver at Stripe er sat op) */
  paymentsEnabled: boolean
  packages: PricePackage[]
  /** Mangler, indtil træneren har gemt siden Priser. Brug meetingPricing() */
  meetings?: MeetingPricing
}

/** Kundens betaling. Skrives kun af serveren, når Stripe melder en betaling. */
export interface Subscription {
  clientId: string
  /** Stripe-status: active, past_due, canceled osv. "paid" = én måned betalt uden abonnement */
  status: string
  mode: 'subscription' | 'payment' | null
  packageId: string | null
  packageName: string | null
  /** Øre */
  amount: number | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  hasCustomer: boolean
}

export interface Db {
  version: number
  profiles: Profile[]
  intakes: Intake[]
  exercises: Exercise[]
  programs: Program[]
  nutrition: NutritionPlan[]
  goals: Goal[]
  notes: Note[]
  availability: AvailabilityWindow[]
  bookings: Booking[]
  messages: Message[]
  logs: WorkoutLog[]
  trainer: TrainerProfile
  settings: Settings
  pricing: Pricing
  subscriptions: Subscription[]
  /** Optagne tider fra alle kunder (uden navne), så man ikke kan dobbeltbooke */
  busy: { start: string; minutes: number }[]
}
