# Teams > Riders: liga i miejsce, Aside zawodnika

`/speedway/teams?tab=riders&roster=ANG&metrics=stats`

## Zakres

- Obok selektorów klubu i sezonu: liga i miejsce w wybranym sezonie (bieżący sezon = obecne miejsce, `–` przed pierwszym meczem). Dla nacji i Free Agents nic.
- Aside zawodnika po kliknięciu wiersza, zasady jak w Competitions (`MasterDetail`): na lg+ zawsze widoczny (domyślnie pierwszy z listy), na mobile tylko z `?rider=`.
- Nagłówek: nazwisko, klub, wiek, nacja, selektor sezonu (niezależny od selektora nad tabelą).
- Zakładki: `Stats` (osobny blok na rozgrywki), `Games` (mecze dwóch drużyn: liga, puchar, SuperCup, Nation League / Junior / Games), `Skills`, `Trophy` (medale i wygrane rundy National Championship (IMK) i Grand Prix, wszystkie sezony).

## URL

`rider=<id>`, `riderPanel=games|skills|trophy` (domyślnie `stats`), `riderSeason=season-1` (domyślnie sezon listy).

## Skąd dane

| Sezon      | Źródło                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------- |
| zakończony | `data/history/season-N-riders.json` (`scripts/build-rider-history.ts --season season-N`)    |
| bieżący    | liczone z bazy: skróty meczów, rekordy `event-*` i `individual-*` (tylko dla otwartej karty) |

Obie ścieżki liczy ten sam czysty kod: `sim/rider-profile/build.ts`. Kontrola sezonu 1 z archiwum: `scripts/check-rider-profile.ts`.

## Nowy zakończony sezon

1. Kroki z `docs/history.md`.
2. `pnpm dlx tsx scripts/build-rider-history.ts --season season-N`.
3. Dopisz plik w `FILES` w `api/rider-profile.ts`.

## Później

- Games: turnieje (Pairs, Fours, Regio, nacje) i Individual, z miejscem zamiast pary zespołów.
- Kolejne wyróżnienia w Trophy.
- Logo lig zamiast znaczków ze skrótem.
