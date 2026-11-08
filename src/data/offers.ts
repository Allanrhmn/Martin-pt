// Martins tilbud på siden “Hvad tilbyder jeg”. Teksterne er Martins egne.
export interface Offer {
  id: string
  title: string
  photo: string
  icon: string
  /** Afsnit i introen */
  text: string[]
  /** Kort intro til forsiden */
  short: string
  /** “Det får du ud af det” */
  includes: string[]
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
    short: 'En stærkere krop, færre skavanker og mere overskud. Du lærer teknikken fra bunden.',
    includes: [
      'Du bygger muskler og forbrænder mere.',
      'Ryg og led bliver stærkere, så gamle skader fylder mindre.',
      'Du får mere overskud i hverdagen.',
      'Du ved, hvad du skal gøre, når du står i centret.',
      'Planen kan laves til centret eller til hjemmetræning.',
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
    short: 'Mere muskelmasse med et program, hvor belastningen stiger, og en kostplan, der passer.',
    includes: [
      'En mere markeret og atletisk krop.',
      'Du kan følge din styrke i træningsloggen.',
      'Du ved, hvad du skal lave hver gang.',
      'Du lærer at spise nok til at bygge muskler uden at tage unødigt fedt på.',
      'Du lærer principperne, så du kan fortsætte på egen hånd.',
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
    short: 'Bedre kondition til hverdagen, dit første 5 km-løb eller din sport.',
    includes: [
      'Mere energi efter en lang arbejdsdag.',
      'Lavere hvilepuls og et stærkere hjerte.',
      'Højere forbrænding, hvis du vil tabe dig.',
      'Vi starter, hvor du er, så du undgår skader.',
      'Træning med høj puls kan dæmpe stress.',
    ],
  },
]
