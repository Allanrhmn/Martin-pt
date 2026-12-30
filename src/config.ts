// Kontaktoplysninger og tekster på den offentlige side.

export const site = {
  businessName: 'EnergizeMe',
  domain: 'www.energizeme.dk',
  trainerName: 'Martin',
  email: 'energizeme-kontakt@outlook.com',
  /** Tom = telefonnummeret vises ikke på siden */
  phone: '',
  city: 'Odense',
  /** Udfyldes, når Martin har et CVR-nummer. Vises i bunden af siden. */
  cvr: '',
  address: '',
  heroTitle: 'Bliv stærkere',
  /** Vises i accentfarve efter heroTitle */
  heroAccent: 'med en plan',
  heroText: 'Online personlig træning med program, kostplan og opfølgning i en app.',
  aboutTitle: 'Om mig',
  // Teksten om Martin, billede, specialer og videolink rettes under "Min profil" i admin.
  /** Citater i karrusellen på forsiden og “Om mig” */
  quotes: [
    'Du skal ikke være i form for at starte. Du skal starte for at komme i form.',
    'En dag … eller dag 1. Invester i dig selv!',
    'Den bedste træning er den, du møder op til.',
  ],
  /** true = videokald åbner inde i appen (Daily). Kræver DAILY_API_KEY i Supabase og funktionen video-call. */
  inAppVideo: false,
  /** Offentlig nøgle til push-beskeder (Web Push). Den private ligger kun i Supabase (VAPID_PRIVATE_KEY). */
  vapidPublicKey: 'BGW4logAQIuvBqDtW4CXQqS9S6E4OcwVh_loFKY6XfIhVrUpwmeF8-yizuCGywoIZsY3l-hxqEzJlZoeqfWWjjM',
  /**
   * Uddannelsesbeviser, der vises som mærker på forsiden og på “Om mig”.
   * Med image kan man trykke på mærket og se beviset. Billedet er offentligt, så fjern fødselsdato og lignende først.
   */
  certificates: [
    {
      title: 'UEFA C1 Diploma',
      issuer: 'Dansk Boldspil-Union (DBU)',
      year: 2025,
      image: { src: '/img/diplom-uefa-c1.webp', width: 1406, height: 1988 },
    },
    {
      // Der står intet årstal på beviset. Tilføj year, når det kendes.
      title: 'Fitnessinstruktør',
      issuer: 'GymDanmark og DGI',
      image: { src: '/img/bevis-fitnessinstruktoer.webp', width: 1398, height: 2048 },
    },
  ] as { title: string; issuer: string; year?: number; image?: { src: string; width: number; height: number } }[],
  /** Tal under knapperne i toppen af forsiden. Tæller op, når siden åbnes. years = trænerens antal år fra "Min profil". */
  stats: [
    { value: 290, suffix: '+', label: 'øvelser med video' },
    { value: 'years', suffix: '', label: 'år som træner' },
    { value: 100, suffix: ' %', label: 'online, i din egen app' },
  ] as { value: number | 'years'; suffix: string; label: string }[],
  steps: [
    { title: 'Tilmeld dig', text: 'Fortæl om dine mål. Det tager 5 minutter.' },
    { title: 'Opstartsmøde', text: 'Vi mødes, og du får dit program.' },
    { title: 'Træn', text: 'Alt ligger i appen. Jeg følger med.' },
  ],
}

export const GOAL_OPTIONS: [string, string][] = [
  ['Blive stærkere', 'trophy'],
  ['Tabe fedt', 'flame'],
  ['Bygge muskler', 'dumbbell'],
  ['Bedre kondition', 'heart'],
  ['Komme tilbage efter skade', 'share'],
  ['Forberede mig til en sport', 'target'],
]

export const SESSION_OPTIONS = [30, 45, 60, 75, 90]

export const EXPERIENCE_OPTIONS: { value: 'Ny til styrketræning' | 'Lidt erfaring' | 'Erfaren'; text: string }[] = [
  { value: 'Ny til styrketræning', text: 'Jeg har ikke styrketrænet før, eller det er over et år siden.' },
  { value: 'Lidt erfaring', text: 'Jeg har trænet af og til og kender de fleste maskiner og øvelser.' },
  { value: 'Erfaren', text: 'Jeg har trænet fast i over et år og kender teknikken i de store løft.' },
]

export const PLACE_OPTIONS: [string, string][] = [
  ['Fitnesscenter', 'dumbbell'],
  ['Hjemme med udstyr', 'home'],
  ['Hjemme uden udstyr', 'user'],
  ['Udendørs', 'sun'],
]

export const INJURY_AREAS = ['Ryg', 'Nakke', 'Skulder', 'Albue eller håndled', 'Hofte', 'Knæ', 'Ankel eller fod', 'Andet']
