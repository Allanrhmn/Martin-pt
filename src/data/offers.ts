// Martins tilbud på siden “Hvad tilbyder jeg”. Teksterne er Martins egne.
export interface Offer {
  id: string
  title: string
  photo: string
  icon: string
  /** Afsnit i introen */
  text: string[]
  /** “Hvad får du ud af forløbet?” */
  includes: { title: string; text: string }[]
}

export const OFFERS: Offer[] = [
  {
    id: 'styrke',
    title: 'Styrketræning',
    photo: 'hero-press',
    icon: 'dumbbell',
    text: [
      'Styrketræning giver en stærkere krop, færre skavanker og mere overskud. Vi starter, hvor du er, og laver en plan, der passer til dig.',
      'Du behøver ikke kende udstyret eller bruge timer i centret hver dag. Vi tager udgangspunkt i din krop og din kalender, og du lærer teknikken fra bunden, så du undgår skader.',
    ],
    includes: [
      { title: 'Muskler og vægttab', text: 'Du bygger muskler og forbrænder mere.' },
      { title: 'Færre smerter', text: 'Vi styrker led og ryg, så gamle skader fylder mindre.' },
      { title: 'Mere energi', text: 'Du får mere overskud i hverdagen.' },
      { title: 'Styr på teknikken', text: 'Du ved, hvad du skal gøre, når du står i centret.' },
      { title: 'Træn, hvor du vil', text: 'Planen kan laves til centret eller til at træne hjemme.' },
    ],
  },
  {
    id: 'muskler',
    title: 'Muskelopbygning',
    photo: 'day-curl',
    icon: 'trophy',
    text: [
      'Vil du have mere muskelmasse og blive stærkere? Det kræver et program, hvor belastningen stiger over tid, og at du spiser og sover nok.',
      'Måske træner du allerede, men står stille. Du får en trænings- og kostplan, der passer til din krop og din hverdag, så tiden i centret giver resultater.',
    ],
    includes: [
      { title: 'Mere muskelmasse', text: 'En mere markeret og atletisk krop.' },
      { title: 'Mere styrke', text: 'Du kan følge dine fremskridt i træningsloggen.' },
      { title: 'En fast plan', text: 'Du ved, hvad du skal lave hver gang.' },
      { title: 'Kostvejledning', text: 'Du lærer at spise nok til at bygge muskler uden at tage unødigt fedt på.' },
      { title: 'Vaner, der holder', text: 'Du lærer principperne, så du kan fortsætte på egen hånd.' },
    ],
  },
  {
    id: 'kondition',
    title: 'Konditionstræning',
    photo: 'g-kondition',
    icon: 'heart',
    text: [
      'Vil du kunne løbe uden at miste pusten, have mere overskud til børnene eller præstere bedre i din sport? Konditionstræning styrker hjerte, lunger og kredsløb.',
      'Målet kan være dit første 5 km-løb, bedre tider eller bare mere overskud. Træningen passer til dit niveau og kan være intervaller i centret, løb, cykling eller funktionel træning med høj puls. Vi vælger det, du kan lide, for det er det, du bliver ved med.',
    ],
    includes: [
      { title: 'Mere overskud', text: 'Du har mere energi efter en lang arbejdsdag.' },
      { title: 'Hjerte og kredsløb', text: 'Kan sænke blodtryk og hvilepuls.' },
      { title: 'Højere forbrænding', text: 'Hjælper, hvis du vil tabe dig.' },
      { title: 'Progression', text: 'Vi starter, hvor du er, så du undgår skader.' },
      { title: 'Mindre stress', text: 'Træning med høj puls kan dæmpe stress.' },
    ],
  },
]
