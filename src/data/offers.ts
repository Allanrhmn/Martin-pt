// Martins tilbud. Teksterne kan rettes her, indtil de flyttes til Supabase.
export interface Offer {
  id: string
  title: string
  tagline: string
  photo: string
  icon: string
  text: string
  includes: string[]
  forWho: string
}

export const OFFERS: Offer[] = [
  {
    id: 'styrke',
    title: 'Styrketræning',
    tagline: 'Bliv stærkere i de store løft',
    photo: 'hero-press',
    icon: 'dumbbell',
    text: 'Du træner med tunge vægte og få gentagelser, typisk 3–6 pr. sæt, i øvelser som squat, dødløft, bænkpres og skulderpres. Musklerne og nervesystemet lærer at arbejde bedre sammen, så du kan løfte mere. Du får også stærkere knogler og sener, og det mærker du i hverdagen.',
    includes: ['Et program bygget op om de store løft', 'Gennemgang af teknikken, så du løfter sikkert', 'En plan for, hvornår du lægger vægt på', 'Dine rekorder samlet i appen'],
    forWho: 'Dig, der vil kunne løfte mere eller have en stærkere krop til sport og hverdag.',
  },
  {
    id: 'muskler',
    title: 'Muskelopbygning',
    tagline: 'Mere muskelmasse og en strammere krop',
    photo: 'day-curl',
    icon: 'trophy',
    text: 'Du træner med lidt lettere vægte og flere gentagelser, typisk 8–12 pr. sæt, og laver flere sæt til hver muskelgruppe. Musklerne vokser, når belastningen stiger lidt efter lidt, og når du spiser nok protein og sover godt. Derfor hænger træning og kost tæt sammen her.',
    includes: ['Et program delt op efter muskelgrupper', 'Kostvejledning med et dagligt proteinmål', 'Overblik over, hvor mange sæt hver muskel får om ugen', 'Løbende justering, når du går i stå'],
    forWho: 'Dig, der vil bygge muskler eller tabe fedt og samtidig beholde musklerne.',
  },
  {
    id: 'kondition',
    title: 'Konditionstræning',
    tagline: 'Bedre form og mere overskud',
    photo: 'g-kondition',
    icon: 'heart',
    text: 'Træning, der får pulsen op og styrker hjerte og lunger. Det kan være længere ture i roligt tempo på cykel, romaskine eller løbebånd, eller intervaller, hvor du skifter mellem hårdt arbejde og korte pauser. Du får bedre udholdenhed og kommer dig hurtigere mellem sættene, når du styrketræner.',
    includes: ['En plan med både rolig træning og intervaller', 'Tid i stedet for kilo i dit program', 'Træning i centret, udenfor eller derhjemme', 'Pas, du kan logge med det samme i appen'],
    forWho: 'Dig, der vil i bedre form, kunne løbe længere eller tabe dig.',
  },
]
