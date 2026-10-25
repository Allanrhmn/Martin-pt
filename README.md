# EnergizeMe (energizeme.dk)

Webapp til en personlig træner. Træneren styrer kunder, programmer, kost, mål, noter, kalender og beskeder. Kunden ser kun sit eget.

Data ligger i Supabase (Postgres med Row Level Security), og siden udgives på Vercel.

## Kør lokalt

Lav en fil `.env.local` ud fra `.env.example` med projektets URL og anon/publishable key fra Supabase. Kør så:

```sh
npm install
npm run dev
```

Åbn adressen, Vite skriver (normalt http://localhost:5173).

## Første gang

Den første konto, der oprettes under “Log ind” i boksen “Opret trænerkonto”, bliver træner. Boksen forsvinder, når der findes en træner.

## Hvad der er med

**Offentlig side:** Start, Om mig, Tilmeld og book, Log ind.

**Tilmelding i fem trin:** oplysninger, mål, træning (dage, tid, erfaring, steder), skader og samtykke (GDPR), opstartsmøde cirka en uge frem. Kundeprofilen bliver oprettet automatisk, og træneren sender en velkomstbesked.

**Træner:**
- Oversigt med “Kræver opmærksomhed” (ubesvarede beskeder, nævnte skader, kunder uden program, pas der mangler feedback, ingen log i 7 dage) og ugens møder
- Kundekort med hurtigknapper: besked, videokald, træningslog og program
- Feedback på hvert loggede pas, som kunden ser under Historik
- Videokald via et fast link (Google Meet, Zoom eller Teams), som sættes under Min profil
- Min profil: billede, motto, tekst, specialer og uddannelse, som vises på “Om mig”
- Kunder med fanerne Profil, Program, Træningslog, Kost, Mål, Noter, Beskeder og Møder
- Øvelsesbibliotek opdelt efter muskelgruppe med videolink og teknik-noter
- Programbygger med øvelsesbiblioteket ved siden af: vælg muskelgruppe og tilføj øvelser til den valgte dag med ét klik
- Programskabeloner, som kopieres til kunder og derefter kan rettes
- Kalender med faste ledige tider, længde pr. tid, varsel og aflysning
- Træningslog pr. kunde: planlagt mod faktisk, udvikling pr. øvelse og sæt pr. muskelgruppe

**Kunde:**
- Overblik med næste pas, næste møde, streak, nye beskeder og seneste note
- Program med “Start pas”: log vægt og reps sæt for sæt, pausetimer, skivekalkulator, forslag til progression og personlige rekorder
- Kost, mål, noter, booking (aflys frem til 24 timer før), beskeder og kontakt

## Mappestruktur

```
src/
  config.ts          Tekster til den offentlige side og valgmuligheder i tilmeldingen
  data/types.ts      Datamodellen
  data/defaults.ts   Startværdier: trænerprofil, faste tider, øvelsesnoter
  data/offers.ts     Teksterne på “Hvad tilbyder jeg”
  data/store.ts      Lokalt spejl af databasen. Ændringer gemmes i Supabase, og Realtime henter andres ændringer
  data/api.ts        Alle handlinger: login, programmer, booking, beskeder osv.
  lib/supabase.ts    Supabase-klienten
  lib/training.ts    Progression, skivekalkulator, rekorder, streak, udvikling
  pages/public       Offentlig side og tilmelding
  pages/admin        Trænerens sider
  pages/client       Kundens sider og træningspasset
supabase/schema.sql  Tabeller, RLS-regler, tilmelding (trigger) og GDPR-funktioner
```

## Sådan virker data

- `profiles` har egne kolonner, fordi adgangsreglerne bygger på rollen.
- De øvrige tabeller (`programs`, `logs`, `messages` osv.) gemmer én post pr. række i kolonnen `data` (jsonb) med felterne fra `types.ts`. `client_id` styrer, hvem der må se rækken.
- Ved tilmelding sendes navn, svar og evt. opstartsmøde med i `signUp`. Triggeren `handle_new_user` opretter profil, svar, booking og velkomstbesked.
- `app_config` indeholder trænerprofil, faste tider og indstillinger. Den kan læses af alle besøgende.

## Tekster der skal skiftes ud

E-mail og telefon i `src/config.ts` er stadig eksempler og skal skiftes til Martins egne. Tjek også teksten under “Min profil” i admin.

## Billeder

Billederne ligger i `public/img` som WebP.

- Træningsfotos og madbilleder er fra [Unsplash](https://unsplash.com/license). Licensen tillader gratis brug, også kommercielt, uden kreditering.
- `martin.webp` er Martins eget profilbillede.
- `cp-night` og `cp-training` er fra clubperformance.dk.

Skift et billede ved at lægge en ny fil med samme navn i `public/img`, eller ret stierne i `src/lib/images.ts`.

## Øvelser og tegninger

Biblioteket har 302 øvelser fra samme kilder som Club Performance. De ligger i `src/data/exercises.generated.ts` og tegningerne i `public/ex` (tre billeder pr. øvelse i én WebP-fil). Filen genereres med `scripts/build-exercises.py`.

- Øvelsesillustrationer: Bryl Lim, “Workout Guide” (github.com/bryllim/workout-guide), baseret på Everkinetic (github.com/everkinetic/data). Licens: CC BY-SA 4.0. Ændringer: de tre billeder pr. øvelse er samlet i én fil og skaleret ned. Tegningerne vises på mørk baggrund. Filerne i `public/ex` er derfor også under CC BY-SA 4.0.
- Øvelsesdata: free-exercise-db (github.com/yuhonas/free-exercise-db), Unlicense (public domain). Bruges til instruktionerne (på engelsk), hvor navnet passer.
- Muskelfiguren: react-body-highlighter, © 2020 GV79 (github.com/GV79/react-body-highlighter), MIT.

Krediteringen vises nederst på den offentlige side, på siden Øvelser og ved hver øvelse.
