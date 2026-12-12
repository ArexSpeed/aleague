# [FEATURE] Nation Fours i Nation Pairs (Open i Junior)

Specyfikacje: `docs/competitions/nations.md`, `docs/match-format/four-team.md`, `docs/match-format/pairs-8.md`.
Po każdym zadaniu: `pnpm typecheck && pnpm lint && pnpm build`. Bez nowych zależności i zmian w schemacie bazy.

## Decyzja architektoniczna

Mecz wielu drużyn to **osobny model "team event"**, a nie przeróbka `home`/`away`. Powód: `StoredMatch`, `PlayedHeat`, `computeTeamStats`, `computeRiderStats`, `isFinished` (stałe 15 biegów) i cały widok meczu zakładają dwie strony. Tak samo rozwiązane są turnieje indywidualne (własna strona pod tą samą trasą). Liga, Cup i Nation League zostają bez zmian.

- Silnik: `engine/v1/event/`, używa istniejących `simulateHeat`, `createRng`, `rollDayForm`.
- Zapis: ta sama tabela, `fixture_id = "event-" + id meczu`.
- Strona: `/speedway/matches/<id>`.
- Ten model obsłuży później Fours i Pairs klubowe oraz Regio.

Kolejność: najpierw Pairs od początku do końca (bez nominacji i taktycznej), potem Fours.

## Trzy pułapki w obecnym kodzie (naprawić w zadaniu 1)

1. `squadKindOf` uznaje za juniorskie tylko `nation-junior`, więc `nation-junior-fours` dostałby skład Open.
2. `matchCapabilities` sprawdza `startsWith("nation-junior-")`, więc odblokowałby akcje dwustronne dla `nation-junior-fours-*` i `nation-junior-pairs-*`.
3. `NATION_STATS_SOURCES` waliduje i selektor Aside, i parametr `competition` strony. Dodanie źródeł juniorskich wymaga rozdzielenia na dwie listy.

---

## 1. Definicje i terminarz

- NOWY PLIK `data/season-1/nation-events.json`, `types/team-event.ts`, `sim/team-event/ids.ts`, `definition.ts`, `fixtures.ts`, `scripts/check-nation-events.ts`
- DOPISZ `data/season.ts`; ZAMIEŃ `sim/national-squad.ts` (`squadKindOf`), `sim/match-capabilities.ts`

Definicja: `id` (`nation-fours`, `nation-junior-fours`, `nation-pairs`, `nation-junior-pairs`), `matchFormat` (`four-team` / `pairs-8`), `juniors`, `seedOrder` (8 kodów), jeden `host` na rozgrywki, etapy. Mecze: `nation-fours-semi-1`, `-semi-2`, `-final` (analogicznie junior), `nation-pairs-final`, `nation-junior-pairs-final`. Uczestnicy to lista `slots`; w finale Fours sloty `{ stage: "semi-1", place: 1 }`.

Gotowe gdy: skrypt potwierdza 8 meczów, każdy naród raz w półfinałach danej kategorii (grupy 1,4,5,8 i 2,3,6,7), `squadKindOf("nation-junior-fours") === "junior"`.

## 2. Widoki Table i Fixtures (jeszcze bez wyników)

- NOWY PLIK `api/team-event.ts`, `views/competitions/nations/events/events-table-view.tsx`, `events-fixtures-view.tsx`, `event-card.tsx`
- ZAMIEŃ `league/search-params.ts`, `league-filters.tsx`, `league-view.tsx`

Trzecia linia filtrów `Seniors / Juniors` (`category=senior|junior`) tylko dla 4Teams i Pairs. Taby: Table, Fixtures, Stats, History.

- Pairs Table: `Pos, Nation, Heats, 1st, 2nd, 3rd, Pts` (8 wierszy, zera).
- Fours Table: sekcje `Semifinal 1`, `Semifinal 2`, `Final` (po 4 narody, oznaczony awans top 2), pod nimi `Final standings` 1-8.
- Fixtures: karty meczów z listą narodów (Fours 3, Pairs 1). Klik w naród otwiera Aside.

Gotowe gdy: żadnego "w kolejnym kroku" dla 4Teams i Pairs, zmiana rozgrywek czyści `category`.

## 3. Silnik: formaty jako dane

- NOWY PLIK `engine/v1/event/format.ts`, `engine/v1/event/formats.ts`, `scripts/check-event-formats.ts`

`EventFormat`: liczba drużyn, zawodników na drużynę, numery rezerwowych, tabela biegów jako numery zawodników `[A, B, C, D]`, `pointsByPosition`, definicje biegów nominowanych, reguły zmian. Kaski wg toru: red, white, blue, yellow. W `PAIRS_8` biegi 29 i 30 wynikają z tabeli po 28 biegach. `PAIRS_8` i `FOUR_TEAM` (biegi 1-16 z tabeli, 17-20 jako miejsce w rankingu drużyny).

Gotowe gdy: skrypt sprawdza niezmienniki obu dokumentów (Pairs: 28 zestawów par, po 7 startów; Fours: po 4 starty w biegach 1-16, biegi 1-4 jednej drużyny, 5-16 po jednym z każdej).

## 4. Silnik: biegi i klasyfikacja

- NOWY PLIK `engine/v1/event/match.ts`, `engine/v1/event/classify.ts`, `scripts/check-event-play.ts`

`eventStarts`, `playEventHeat`, `setEventHeat`, `finishEvent`, `classifyEvent`. Zawodnik w wyniku biegu ma `team` (indeks) zamiast `side`. Koniec meczu to `heats.length === format.heats.length`. Nominacje 17-20 (ranking jak w `rankTeam`, uogólniony). Remisy wg dokumentów.

Gotowe gdy: ten sam seed daje ten sam mecz; suma punktów Pairs = 270 (252 do tabeli), Fours = 120; remisy przetestowane na ręcznie ułożonych biegach.

## 5. Zapis i akcje

- NOWY PLIK `sim/team-event/setup.ts`, `sim/team-event/actions.ts`
- ZAMIEŃ `sim/results-store.ts` (`readMatches` pomija prefiks `event-`, jak `squad-`)

Akcje: start biegu, set, undo, simulate, reset (z `SIM_TOOLS`). Litery i numery par losowane z seeda meczu. Domyślne składy z reprezentacji (5 w Fours, 3 w Pairs). Reset sezonu czyści też te mecze.

Gotowe gdy: mecz zapisuje się i odczytuje, a tabele ligi i Nations League nie zmieniają się.

## 6. Strona meczu: Info i Heats

- NOWY PLIK `views/matches/team-event/` (`event-page.tsx`, `event-view.tsx`, `event-params.ts`, `tabs/info-tab.tsx`, `tabs/heats-tab.tsx`, `tabs/heat-card.tsx`, `sim/*`)
- ZAMIEŃ `views/matches/match/match-page.tsx` (rozgałęzienie jak dla turniejów indywidualnych)

Wzór: `views/matches/individual-tournament/`. Taby `Info, Squads, Heats, Table`. Karta biegu: 4 tory, kask, kod narodu, numer, punkty. Link wstecz do Competitions z właściwym `competition` i `category`. Karty z Fixtures stają się klikalne.

Gotowe gdy: Pairs da się rozegrać od biegu 1 do 30 na telefonie i desktopie.

## 7. Squads i skład przed meczem

- NOWY PLIK `tabs/squads-tab.tsx`, `lineup-sheet.tsx`

Sekcja na drużynę (4+1 lub 2+1). Zmiana tylko przed biegiem 1: zawodnik ze składu = zamiana numerów, spoza = podmiana. Junior tylko juniorzy.

Gotowe gdy: po biegu 1 edycja jest zablokowana, duplikat zwraca czytelny błąd.

## 8. Aside meczu i tab Table

- NOWY PLIK `aside/points-panel.tsx`, `rider-panel.tsx`, `heat-panel.tsx`, `tabs/table-tab.tsx`

Aside: `Points` (drużyny i zawodnicy), `Rider` (biegi zawodnika), `Heat`. Table: klasyfikacja drużyn (`Pos, Nation, Pts, 1st, 2nd, 3rd`); w Pairs dodatkowo macierz 8×8 nie jest potrzebna.

## 9. Zmiany zawodników

- NOWY PLIK `engine/v1/event/substitutions.ts`, `scripts/check-event-subs.ts`

Rezerwa zwykła (limit 5 biegów). Tylko Fours: taktyczna od biegu 5 przy stracie >= 6 do lidera, raz na zawodnika. Przełącznik `Normal / Tactic`, niedozwolone opcje wyłączone z podpowiedzią.

## 10. Awanse i wyniki w rozgrywkach

- NOWY PLIK `sim/team-event/resolve.ts`
- ZAMIEŃ widoki z zadania 2

Rozstawienie: końcowa tabela `nation-league`, a gdy nierozstrzygnięta, `seedOrder` z definicji. Top 2 z półfinałów trafia do finału (skład finału zapisany w meczu przy starcie). Miejsca 5-6: trzecie z półfinałów, 7-8: czwarte (w parze wg punktów, potem wg rozstawienia). Cofnięcie lub reset półfinału zablokowane, gdy finał wystartował.

Gotowe gdy: Table i Fixtures pokazują wyniki, finał odblokowuje się po obu półfinałach.

## 11. Statystyki

- NOWY PLIK `sim/team-event/stats.ts`, `views/competitions/nations/events/events-stats-view.tsx`

`computeEventRiderStats(records, tag)` zwraca kształt `RiderStats`. Użyj `RidersTable` i `StatsToolbar` z `showVenue={false}`. Każdy z 4 tagów liczony osobno. Klik w zawodnika otwiera Aside narodu na `Riders`.

Gotowe gdy: punkty Pairs nie mieszają się z Fours ani z Nation League, juniorzy osobno.

## 12. Aside narodu

- ZAMIEŃ `competitions-config.ts` (`NATION_COMPETITIONS` dla strony, `NATION_STATS_SOURCES` dla Aside + `junior-fours`, `junior-pairs`), `sim/nation-panel.ts`, `api/nation-panel.ts`, `league-aside.tsx`, `shared/aside/team-panel-view.tsx`, `scripts/check-nation-panel.ts`
- NOWY PLIK `shared/aside/team/event-stats.tsx`, `event-games.tsx`

`TeamPanelView` dostaje opcjonalne `statsContent` i `gamesContent` (jak `details`), bo Won/Draw/Lose i przeciwnik nie pasują do turnieju.

- Stats: `Pos`, `Events`, `Points`, `Heats`, `1st / 2nd / 3rd`.
- Games: wiersz na mecz: `SF1 / SF2 / Final`, miejsce, punkty, link.
- Riders: skład (open lub junior) ze statystykami tylko z tego tagu.

Opcje selektora: `League, Junior, Games, 4Teams, 4Teams Junior, Pairs, Pairs Junior`.

## 13. Później (opcjonalnie)

- Automatyczne zmiany (coach) dla team event.
- Zamiana torów w parze.
- Medale `pair` i `fourTeam` na kartach narodów z wyników.
- Użycie modelu dla Fours i Pairs klubowych oraz Regio.
