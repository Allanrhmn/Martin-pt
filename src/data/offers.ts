// Martins tilbud på siden “Hvad tilbyder jeg”. Teksterne er Martins egne.
export interface Offer {
  id: string
  title: string
  tagline: string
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
    tagline: 'Bliv stærkere, sundere og mere modstandsdygtig',
    photo: 'hero-press',
    icon: 'dumbbell',
    text: [
      'Styrketræning handler ikke om at løfte tungest. Det handler om at bygge en krop, der kan holde til livet og giver dig mere energi og selvtillid. Uanset dit udgangspunkt laver vi en plan, der passer til dig.',
      'Du behøver ikke bruge timer i fitnesscentret hver dag eller kende alt udstyret på forhånd. Vi tager udgangspunkt i din krop og din kalender og bygger fundamentet op fra bunden, så du lærer den rigtige teknik, undgår skader og holder motivationen hele vejen.',
    ],
    includes: [
      { title: 'Øget muskelmasse og vægttab', text: 'Forbrændingen stiger, og kroppen bliver strammet op.' },
      { title: 'Færre smerter i hverdagen', text: 'Vi styrker dine led og din ryg, så gamle skader og skavanker fylder mindre.' },
      { title: 'Mere energi', text: 'Du mærker et fysisk og mentalt overskud i hverdagen.' },
      { title: 'Tryghed og teknik', text: 'Slut med at føle dig usikker i fitnesscentret. Du lærer præcis, hvad du skal gøre.' },
      { title: 'Fleksibilitet', text: 'Planen passer, uanset om du træner i centret eller derhjemme.' },
    ],
  },
  {
    id: 'muskler',
    title: 'Muskelopbygning',
    tagline: 'Form din krop med struktur og resultater',
    photo: 'day-curl',
    icon: 'trophy',
    text: [
      'Vil du have en mere markeret og stærk krop? Muskelopbygning handler ikke om tilfældige mavebøjninger eller endeløse timer i centret, men om det rigtige system, nok mad og en belastning, der får kroppen til at rykke sig.',
      'Måske træner du allerede, men resultaterne udebliver, eller du står stille. Vi udfordrer musklerne lidt mere over tid og sørger for den rette restitution og kost. Du får en trænings- og kostplan, der passer til din krop og din hverdag, så timerne i centret betaler sig.',
    ],
    includes: [
      { title: 'Synlig muskelmasse', text: 'En mere markeret og atletisk krop.' },
      { title: 'Mere styrke', text: 'Tydelige fremskridt i, hvor meget du kan løfte.' },
      { title: 'Evidensbaseret plan', text: 'Slut med at gætte. Dit program bygger på det, der virker.' },
      { title: 'Kostvejledning', text: 'Du lærer at spise nok og rigtigt til at bygge muskler uden at tage unødigt fedt på.' },
      { title: 'Vaner, der holder', text: 'Du forstår principperne bag træningen, så du kan holde fast i resultaterne.' },
    ],
  },
  {
    id: 'kondition',
    title: 'Konditionstræning',
    tagline: 'Mere energi og et stærkere helbred',
    photo: 'g-kondition',
    icon: 'heart',
    text: [
      'Drømmer du om at kunne løbe uden at miste pusten, have mere overskud til børnene eller præstere bedre i din sport? Konditionstræning handler ikke om ensformig cardio i timevis, men om at styrke hjerte, lunger og kredsløb på en måde, du kan holde motivationen i.',
      'Uanset om målet er dit første 5 km-løb, bedre tider eller bare mere overskud, tilpasser vi træningen til dit niveau. Det kan være intervaller i centret, løb udenfor, cykling eller funktionel træning med høj puls. Vi finder det, du synes er sjovt, for det er det, du bliver ved med.',
    ],
    includes: [
      { title: 'Mere overskud i hverdagen', text: 'Slut med at føle dig drænet efter en lang arbejdsdag.' },
      { title: 'Stærkt hjerte og kredsløb', text: 'Kan sænke blodtryk og hvilepuls og styrke dit helbred generelt.' },
      { title: 'Højere forbrænding', text: 'Et godt værktøj til vægttab.' },
      { title: 'Progression, der passer dig', text: 'Vi starter, hvor du er, så du undgår skader.' },
      { title: 'Mentalt frirum', text: 'Stress fylder mindre, når pulsen kommer op.' },
    ],
  },
]
