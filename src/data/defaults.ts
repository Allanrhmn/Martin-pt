// Startværdier, før Martin selv har rettet noget.
import { LIBRARY } from './exercises.generated'
import { VIDEOS } from './videos.generated'
import type { AvailabilityWindow, Exercise, MeetingPricing, Settings, TrainerProfile, Pricing } from './types'

// Martins egne teknik-noter til de øvelser, der bruges i eksempelprogrammerne
export const NOTES: Record<string, string> = {
  'squat': 'Fødderne i skulderbredde. Knæene følger tæerne. Gå ned, til hoften er under knæet, hvis mobiliteten tillader det.',
  'goblet-squat': 'Hold vægten tæt ind til brystet. Albuerne peger ned mellem knæene i bunden.',
  'leg-press': 'Lænden bliver i ryglænet hele vejen. Lås ikke knæene i toppen.',
  'bulgarian-split-squat': 'Bagerste fod på bænken. Det meste af vægten på forreste ben.',
  'lying-leg-curl': 'Langsom vej ned, 3 sekunder.',
  'romanian-deadlift': 'Skub hoften bagud med let bøjede knæ. Stangen glider tæt langs benene. Stop, når du mærker baglåret stramme.',
  'hip-thrust': 'Hagen ned mod brystet. Pres op, til hofte og skuldre er på linje, og hold et sekund i toppen.',
  'deadlift': 'Stram ryggen, før stangen forlader gulvet. Skub gulvet væk med benene.',
  'bench-press': 'Skulderbladene samlet og trukket ned. Stangen rører brystet lige under brystvorterne.',
  'incline-dumbbell-press': 'Bænken i 30 grader. Albuerne i ca. 45 grader fra kroppen.',
  'push-up': 'Kroppen i én lige linje. Gør dem med hænderne på en bænk, hvis det er for tungt.',
  'lat-pulldown': 'Træk stangen ned til øverste del af brystet. Undgå at svaje bagover.',
  'one-arm-dumbbell-row': 'Træk albuen op mod hoften, ikke mod skulderen.',
  'seated-row': 'Brystet frem, skuldrene væk fra ørerne. Pause et sekund, når håndtaget rører maven.',
  'pull-up': 'Brug elastik eller assisteret maskine, til du kan lave 5 rene gentagelser.',
  'seated-dumbbell-press': 'Stram maven, så lænden ikke svajer. Pres vægtene op og en anelse ind mod hinanden.',
  'lateral-raise': 'Let bøjede albuer. Løft til skulderhøjde, ikke højere.',
  'face-pull': 'Træk rebet mod panden og drej hænderne udad til sidst.',
  'bicep-curl': 'Albuerne bliver ved siden af kroppen.',
  'tricep-pushdown': 'Overarmene står stille. Stræk helt ud i bunden.',
  'plank': 'Pres albuerne ned i gulvet og spænd ballerne. Hold kroppen lige.',
  'dead-bug': 'Lænden presset mod gulvet hele tiden. Langsomt og kontrolleret.',
  'pallof-press': 'Stå sidelæns til kablet og pres lige frem uden at lade kroppen dreje.',
  'rowing': '30 sek. hårdt, 90 sek. roligt. Tæl taget med på skærmen.',
  'cycling': 'Et tempo, hvor du kan tale i hele sætninger.',
}


export const libraryExercises = (): Exercise[] =>
  LIBRARY.map((e) => ({ ...e, videoUrl: VIDEOS[e.slug] ? `https://youtu.be/${VIDEOS[e.slug][0]}` : '', notes: NOTES[e.slug] ?? '' }))

export const DEFAULT_AVAILABILITY: AvailabilityWindow[] = [
      { id: 'av1', weekday: 1, start: '07:00', end: '10:00' },
      { id: 'av2', weekday: 2, start: '16:00', end: '20:00' },
      { id: 'av3', weekday: 3, start: '07:00', end: '10:00' },
      { id: 'av4', weekday: 4, start: '16:00', end: '20:00' },
      { id: 'av5', weekday: 6, start: '09:00', end: '12:00' },
    ]

export const DEFAULT_TRAINER: TrainerProfile = {
      photo: 'img/martin.webp',
      title: 'Personlig træner',
      quote: 'Du skal ikke være i form for at starte. Du skal starte for at komme i form.',
      bio: 'Jeg hedder Martin og er online personlig træner. Jeg træner primært folk, der vil blive stærkere, tabe sig eller komme tilbage efter en skade.\n\nNår du starter, mødes vi til et opstartsmøde. Inden da har du fortalt mig om dine mål og eventuelle skader, så jeg har et udkast til dit program klar, når vi ses.\n\nDit program, din kostvejledning og mine noter ligger her på siden, og du kan skrive til mig eller booke et videokald, når du har spørgsmål.',
      specialties: ['Styrketræning', 'Vægttab', 'Genoptræning efter skader', 'Begyndere'],
      education: ['Uddannet personlig træner', 'Kursus i kost og ernæring'],
      yearsExperience: 5,
      instagram: '',
      videoLink: '',
    }

export const DEFAULT_PRICING: Pricing = { showOnSite: false, paymentsEnabled: false, packages: [] }
export const DEFAULT_MEETINGS: MeetingPricing = { includedPerMonth: 1, hourRate: 300 }
export const DEFAULT_SETTINGS: Settings = { slotMinutes: 30, bookAheadWeeks: 4, minNoticeHours: 12 }
/** Databasen blev oprettet med den gamle standard på 60 minutter. Den gælder kun, hvis træneren selv har gemt den. */
export const readSettings = (s: Settings): Settings => (s.lengthChosen ? s : { ...s, slotMinutes: DEFAULT_SETTINGS.slotMinutes })
