# Teams > Transfers

## Zasady

- Zawodnik zmienia klub najwyżej raz w sezonie. Przeniesienie z powrotem do poprzedniego klubu cofa transfer.
- Transfer robi się w `Teams > Riders`. Zapis trafia do `aleague.speedway_transfers` (`docs/sql/transfers.sql`).
- Nowi juniorzy i zawodnicy dodani ręcznie nie są transferami.
- `All teams`: kadry wybranego sezonu, żółty = przyszedł w tym sezonie, pod spodem `OUT`.
  Czerwony = brakuje do 10 zawodników lub 4 juniorów (do 21 lat).
- W `All teams` (bieżący, aktywny sezon, owner): klik w zawodnika otwiera `Edit rider`,
  klik w `Missing …` otwiera `Add rider` z wybranym klubem.
- Wybrany zespół: transfery sezon po sezonie.

## Wdrożenie

- [ ] `docs/sql/transfers.sql` w Supabase (przed deployem)
- [ ] `pnpm dlx tsx --env-file=.env.local scripts/backfill-transfers.ts`, potem z `--write`

## Później

- [ ] Start sezonu dopełnia juniorów do 4 (dziś `MIN_JUNIORS = 3`)
