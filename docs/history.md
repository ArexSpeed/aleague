# History: zakończone sezony

Zakładka `History` w `/speedway/competitions?kind=league&tab=history`: tabela i terminarz zakończonego sezonu oraz podgląd jego meczów. Bieżący sezon (`CURRENT_SEASON_ID`) nigdy nie jest na liście.

## Co pokazuje

- Selektor `Season` (trzeci wiersz filtrów, tylko w History przy `kind=league`). Pierwszy wiersz to rodzaj rozgrywek, drugi to liga (`group`).
- Tabela ligi jak w Table (z filtrem All / Home / Away i Detailed / Compact). Liga z fazą finałową ma dwie tabele (Championship / Promotion / Relegation), miejsca są ciągłe.
- Pod tabelą Fixtures jak w zakładce Fixtures: kolejki od 1, w West Gold 1-22 i 23-32.
- Wynik na karcie otwiera mecz tego sezonu (Info, Squads, Heats, aside z biegiem i zawodnikiem), tylko do odczytu.

## URL i id

- Sezon: `season=1`. Pomijany, gdy to najnowszy zakończony sezon (`LATEST_HISTORY_SEASON`).
- Id meczu historycznego: `s<sezon>-<id meczu>`, np. `s1-west-gold-regular-01-1`, URL `/speedway/matches/s1-west-gold-regular-01-1`. Te same id meczów istnieją w każdym sezonie, numer sezonu mówi, o który chodzi. Mecze bieżącego sezonu zostają z gołym id.
- Helpery: `sim/history-match-id.ts` (`historyMatchId`, `parseHistoryMatchId`, `seasonIdOf`). Czysty kod, bez importów danych sezonu.
- Przycisk Back w meczu wraca do History właściwej ligi i sezonu.

## Skąd dane

| Co                                         | Źródło                                                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Tabele, lista meczów z wynikami, kluby     | plik `data/history/season-N-league.json` (zbudowany skryptem, w repo)                                    |
| Pełny mecz (biegi, składy, zmiany, pogoda) | Supabase, wiersz `season_id = season-N`, `fixture_id` bez prefiksu `sN-` (`getRow(fixtureId, seasonId)`) |
| Zawodnicy, kluby, stadiony                 | pliki `data/season-N/*.json` (stan na start sezonu), nie sezon bieżący                                   |
| Średnia z biegu zawodnika (AVG)            | skróty meczów tego sezonu (`readSummaries(seasonId)`)                                                    |
| Format meczu, zasady składu                | `match-formats.json` bieżącego sezonu (bez zmian między sezonami)                                        |

Kod: `api/league-history.ts` (tabele, terminarz, `getHistoryFixture`), `api/match-history.ts` (`getHistoryMatch`, ten sam kształt `Match` co `getMatch`), widok `views/competitions/league/tabs/history/`, strona meczu `views/matches/match/match-page.tsx` wybiera `getHistoryMatch`, gdy id ma prefiks sezonu.

Plik historii powstaje ze skryptu, bo `data/season.ts` ładuje już sezon 2 i istniejący kod nie policzy tabel sezonu 1. Tabele bierze z `backups/season-N/archive.json`, wyniki meczów z `backups/season-N/matches.json`. Skrypt przerywa pracę, gdy któraś liga albo mecz jest niedokończony.

## Jak odtworzyć

1. Eksport sezonu do `backups/season-N/matches.json` (`scripts/export-season.ts --season season-N`).
2. Archiwum: `pnpm dlx tsx scripts/build-archive.ts --in backups/season-N/matches.json --out backups/season-N/archive.json`. Uwaga: `seasonId` jest w tym skrypcie na sztywno `season-1`, dla innego sezonu popraw go.
3. Plik historii ligi: `pnpm dlx tsx scripts/build-league-history.ts --season season-N` -> `sports/speedway/data/history/season-N-league.json`.
4. Historia klubów (karta klubu, osobny plik `data/history/season-N.json`): `scripts/build-club-history.ts`, rejestr w `data/history.ts`.

Skrypt wypisuje mistrza i liczbę meczów każdej ligi (240 / 192 / 80 / 120 w sezonie 1). Gdy liczby się nie zgadzają, nie dodawaj sezonu do listy.

## Dodanie nowego zakończonego sezonu

1. Kroki z "Jak odtworzyć" dla `season-N`.
2. `data/history/seasons.ts`: dopisz `"N"` do `HISTORY_SEASON_IDS` i ustaw `LATEST_HISTORY_SEASON`.
3. `api/league-history.ts`: import pliku `season-N-league.json` i wpis w `FILES`.
4. Selektor, URL, id meczów i widok meczu działają bez zmian. Sprawdź `data/season-N/riders.json` i `clubs.json`, bo skład i stadiony meczu czytane są z nich.

## Ograniczenia

- Brak dat meczów: plik historii ich nie przechowuje (kalendarz gry jest do zrobienia).
- Wiersze tabeli nie są linkami: aside drużyny pokazuje bieżący sezon. Nazwa drużyny w nagłówku meczu linkuje do bieżącej drużyny.
- Mecz historyczny jest tylko do odczytu: bez Test tools, bez edycji składu i ocen (`matchCapabilities` zwraca false dla id z sezonem).
- Zawodnicy w meczu mają umiejętności ze startu sezonu (plus ręczne zmiany zapisane w samym meczu).
- Tylko `kind=league`. Nations, Cup i reszta rozgrywek w History: "w kolejnym kroku".
- Zakładka Stats meczu jest "coming soon", tak samo jak w bieżących meczach.
