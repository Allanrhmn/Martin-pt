// Tekster og kontaktoplysninger til den offentlige side.
// Alt herinde er eksempeltekst og skal skiftes ud med Martins egne.

export const site = {
  businessName: 'Martin PT',
  trainerName: 'Martin',
  email: 'kontakt@martinpt.dk',
  phone: '12 34 56 78',
  city: 'Odense',
  heroTitle: 'Styrketræning lagt til rette',
  /** Vises i accentfarve efter heroTitle */
  heroAccent: 'for dig',
  heroText:
    'Du får et program, der passer til dit mål, din hverdag og din krop. Jeg følger med i, hvordan det går, og justerer undervejs.',
  aboutTitle: 'Om mig',
  // Teksten om Martin, billede, specialer og videolink rettes under "Min profil" i admin.
  steps: [
    { title: 'Tilmeld dig', text: 'Udfyld dine oplysninger og fortæl om dine mål, din træning og eventuelle skader. Det tager cirka fem minutter.' },
    { title: 'Opstartsmøde', text: 'Du vælger en tid cirka en uge frem. Så har jeg nået at lave et udkast til dit program.' },
    { title: 'Træn efter planen', text: 'Dit program og din kostvejledning ligger på din profil. Skriv til mig, når du har brug for det.' },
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
