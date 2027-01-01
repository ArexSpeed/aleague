# History: zakończone sezony

Zakładka `History` w `/speedway/competitions?kind=league&tab=history`: tabela i terminarz zakończonego sezonu oraz podgląd jego meczów. Bieżący sezon (`CURRENT_SEASON_ID`) nigdy nie jest na liście.

## Co pokazuje

- Selektor `Season` (trzeci wiersz filtrów, tylko w History przy `kind=league`). Pierwszy wiersz to rodzaj rozgrywek, drugi to liga (`group`).
- Tabela ligi jak w Table (z filtrem All / Home / Away i Detailed / Compact). Liga z fazą finałową ma dwie tabele (Championship / Promotion / Relegation), miejsca są ciągłe.
- Pod tabelą Fixtures jak w zakładce Fixtures: kolejki od 1, w West Gold 1-22 i 23-32.
- Wynik na karcie otwiera mecz tego sezonu (Info, Squads, Heats, aside z biegiem i zawodnikiem), tylko do odczytu.

## URL i id

- Sezon: `season=1`. Pomijany, gdy to najnowszy zakończony sezon (`LATEST_HISTORY_SEASON`).
- Id meczu historycznego: `s<sezon>-<id meczu>`, np. `s1-west-gold-regular-01-1`, URL `/speedway/matches/s1-west-gold-regular-01-1`. Te same id meczów istnieją w każdym sezonie, numer sezonu mówi, o który chodzi. W URL-u prefiks mają też mecze bieżącego sezonu (`/speedway/matches/s2-west-gold-regular-01-1`), dzięki czemu zapisany link zawsze wskazuje ten sam mecz. Wewnątrz aplikacji (baza, seed, `FIXTURE_BY_ID`, silnik, server actions) mecz bieżącego sezonu ma goły id: strona meczu zdejmuje prefiks bieżącego sezonu (`currentFixtureId`), a linki buduje `matchHref` z `api/match-links.ts`. Stary link bez prefiksu nadal działa i oznacza sezon bieżący.
- Helpery: `sim/history-match-id.ts` (`historyMatchId`, `parseHistoryMatchId`, `seasonIdOf`). Czysty kod, bez importów danych sezonu.
- Przycisk Back w meczu wraca na stronę `/<sport>/history` do właściwych rozgrywek i sezonu.

## Strona History

`/<sport>/history`: taby Results, Stats, Medals, Records, Versus (plan w `docs/tasks/history-page.md`). Results używa tych samych widoków co tab History w Competitions; linki i toolbary budują strony. Parametry URL: `views/history/search-params.ts` (`historyHref`). GPE nie ma w wyborze kraju.

## Cache zamkniętych sezonów

- `api/history-store.ts` > `getHistoryPart(season, part)`: czyta tylko `history->part` (`club`, `league`, `competitions`, `riders`, `roster`).
- Wynik jest w `use cache: remote` z `cacheLife("max")`, tag `history-season-N`. `End season` woła `updateTag`.
- Błąd i brak danych nie trafiają do cache (funkcja rzuca wyjątek).
- Po ręcznej zmianie `speedway_seasons.history` w SQL trzeba wyczyścić cache (Vercel) albo zmienić kod funkcji.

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
2. Archiwum (tylko bieżący sezon): `pnpm dlx tsx scripts/build-archive.ts` -> `backups/season-N/archive.json`. Logika History jest w `sim/season-end/` (`buildSeasonHistory`), skrypty tylko ją wywołują.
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
- Mecze otwierane z History: League, Cup, SuperCup oraz Pairs, Fours i Regio (Tournaments) oraz turnieje Individual (Country, Helmet, GP). Nation: League, Junior i Games (grupy i knockout) oraz 4Teams i Pairs (senior i junior).
- Cup i SuperCup: para ma nogi w `season-N-competitions.json` (`legs`, id `cup-<runda>-<para>-<noga>`), karta nogi otwiera mecz `s<sezon>-<id>`. Skrypt `build-competitions-history.ts` bierze kluby nóg ze składów i ostrzega, gdy różnią się od archiwum.
- Tournaments: karta grupy (Pairs, Fours) albo finału grupy (Regio) otwiera mecz `s<sezon>-tournaments-...` na stronie wielodrużynowej, tylko do odczytu (`readOnly`, bez Test tools). Mecz czytany z wiersza `event-<id>` sezonu, kluby i zawodnicy z plików sezonu. Gospodarz i tor: "–" (zapisany mecz ich nie trzyma). W Regio w History są tylko finały grup, mecze rund r1-r6 nie mają jeszcze linków.
- Individual: pod tabelą cyklu/GP lista turniejów (T1.. / R1..) z podium; karta otwiera `s<sezon>-individual-country-<kraj>-<junior|open>-t<N>` albo `s<sezon>-individual-gp-<junior|open>-r<N>`. Turniej składany z wiersza sezonu i plików sezonu, tylko do odczytu (`readOnly`, bez sterowania symulacją), wynik liczony z zapisanych wyścigów. GPE (kwalifikacje GP) nie ma w archiwum.
- Nation League, Junior i Games: `season-N-competitions.json` ma listę `fixtures` (mecze z nacjami i wynikiem; nacje z `fixtures.json` / `nation-games.json` sezonu), knockout Games to jedna noga pary (`legs`, id `nation-games-<para>`). Mecz składany z wiersza sezonu; nacje i zawodnicy (`rider.nation`) z plików sezonu, tor domyślny gdy nacja nie ma własnego. Średnia w heacie liczona tylko z własnych rozgrywek (League i Junior się nie mieszają). Skład krajowy zapisany w bazie bieżącego sezonu nie jest używany: pierwsi w rosterze są zawodnicy z zapisanego składu meczu.
- Nation 4Teams i Pairs: pod klasyfikacją lista meczów (`nation-<fours|pairs>-semi-1/semi-2/final`, junior: `nation-junior-...`) otwierająca stronę wielodrużynową tylko do odczytu. Gospodarz i tor z definicji sezonu (`nation-events.json`), nacje i skład z zapisanego meczu (`event-<id>`).
- Zakładka Stats meczu jest "coming soon", tak samo jak w bieżących meczach.

### Taby Stats, Medals, Records, Versus

- Zapytania: `sports/speedway/api/history/`. Czyste funkcje: `sports/speedway/sim/history/`.
- Wszystko czyta te same części `history` co reszta (z cache), bez nowych kolumn i zapytań do bazy.
- Stats: jeden sezon. Bez Home/Away i bez upadków, wykluczeń i taśm, bo History ich nie zapisuje.
- Medals i Records: wszystkie zamknięte sezony. Finały lig pochodzą z części `club`, reszta z `competitions`.
- Records: nowy rekord to nowy wpis w `sim/history/records.ts`.
- Versus: mecze bezpośrednie liczą się do bilansu, wspólne turnieje są pokazane osobno.
- Testy: `pnpm dlx tsx scripts/check-medal-table.ts`, `check-history-records.ts`, `check-head-to-head.ts`.
