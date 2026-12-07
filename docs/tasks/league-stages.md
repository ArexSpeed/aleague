# Zadania: faza finałowa lig klubowych

Specyfikacja: `docs/competitions/league.md`. Rób po kolei, jeden task = jeden commit. Po każdym: `pnpm typecheck && pnpm lint && pnpm build`.

## Diagnoza

- `scripts/build-fixtures.ts` bierze tylko `stages[0]`, więc `fixtures.json` nie ma żadnego meczu `final`.
- `takeRanks` (`sim/schedule.ts`), `carryPoints` i `movement` (`competitions.json`) nie są nigdzie używane.
- `getLeagueTeams` (`api/league.ts`) sortuje całą ligę po punktach: bez grup A/B i bez grup finałowych.
- `getTemporaryClubRanking` (`sim/club-ranking.ts`) uzna ligi za zakończone po samej fazie zasadniczej.
- `StandingsLegend` i `positionBadgeClass` zaznaczają jako spadek tylko ostatnie miejsce.

Wspólne dla wszystkich zadań: bez zmian w schemacie bazy, bez nowych zależności, id i treść `fixtures.json` bez zmian (w bazie są już wyniki).

---

## 1. [LEAGUE] Terminarz i skład grup finałowych (czysta logika)

### Cel

Z definicji i wyników wyliczyć mecze fazy finałowej i kluby w nich. Bez zmian w UI.

### Wzór

Puchar robi to samo: mecze bez klubów (`homeId: ""`), uczestnicy wyliczani z wyników (`sim/cup/`).

### Kroki

1. Dodaj Zod schema dla `competitions.json` i parsuj go w `data/season.ts`.
2. W `sim/league/fixtures.ts` wygeneruj mecze etapów `split`: `doubleRoundRobin` na slotach grupy (np. `champions:1..6`), `mergeGroups` dla grup, kolejki numerowane dalej po fazie zasadniczej. Mecz ma `homeId: ""`, `awayId: ""`, a sloty trzymaj w osobnej mapie `fixtureId -> {home, away}`.
3. Przenieś `weekOf` ze skryptu `build-fixtures.ts` do `sim/schedule.ts` i użyj w obu miejscach.
4. W `sim/league/resolve.ts` dodaj `resolveLeagueStages(matches)`: dopóki faza zasadnicza ligi nie jest cała zakończona, zwraca `pending` z liczbą brakujących meczów. Potem sortuje tabelę (osobno A i B w West Silver, tie-break z dokumentu), używa `takeRanks` i zwraca mapę `fixtureId -> {homeId, awayId}`.
5. W `data/season.ts` dodaj `LEAGUE_FINAL_FIXTURES` do `MATCH_FIXTURES`. `SEASON_FIXTURES` zostaje bez zmian.
6. Dodaj `scripts/check-league-stages.ts`.

### Kryteria akceptacji

- [ ] West Gold: 60 meczów, kolejki 23-32. East Silver: 24, kolejki 15-20. West Silver: 60, kolejki 11-20. East Gold: 0.
- [ ] Każda para w grupie gra raz u siebie i raz na wyjeździe, klub raz w kolejce.
- [ ] Brak jednego wyniku fazy zasadniczej = `pending`. Komplet = właściwe kluby w grupach.
- [ ] To samo wejście daje ten sam wynik.

---

## 2. [LEAGUE] Mecze finałowe w Fixtures, na stronie meczu i w symulacji

### Cel

Po 22. kolejce West Gold widać kolejkę 23 i da się ją rozegrać. Istniejące wyniki wystarczą, bez resetu sezonu.

### Miejsca

- `api/fixtures.ts`: `FIXTURES` buduje się raz przy starcie z `SEASON_FIXTURES`. Dołóż mecze finałowe i podstawiaj kluby przy każdym odczycie (`inGroup`, `getFixture`, `getTeamFixtures`, `getMatchdayInfo`). Rozpoczęty mecz bierze kluby z zapisanego `homeId`/`awayId`.
- `sim/cup/resolve-fixture.ts`: `resolveFixture` i `canRewind` obsługują tylko puchar. Dodaj ligę (propozycja: przenieś obie funkcje do `sim/resolve-fixture.ts`). Do rozstrzygania w akcjach użyj `readMatchesByPrefix`, nie `readMatches`.
- `sim/actions.ts`: `simulateRoundAction` filtruje `SEASON_FIXTURES` i woła `newStoredMatch` bez klubów. Wzór: `simulateCupRoundAction`.
- `views/competitions/league/tabs/fixtures/fixtures-tab.tsx`: gdy faza finałowa czeka, krótki komunikat po angielsku, np. "Final stage starts after round 22 (3 matches left)".

### Kryteria akceptacji

- [ ] West Gold po 22 kolejkach pokazuje kolejki 23-32 z klubami.
- [ ] Mecz finałowy otwiera się, ma zwykły skład i 15 biegów, działa Start, Set i Simulate match.
- [ ] "Simulate round 23" rozgrywa 6 meczów.
- [ ] Przed końcem fazy zasadniczej nie ma pustych kart ani błędów.
- [ ] Undo i Reset meczu fazy zasadniczej zwracają błąd, gdy finał tej ligi się rozpoczął. Reset season działa.
- [ ] Puchar i Nations bez regresji.

---

## 3. [LEAGUE] Tabele: grupy A/B, grupy finałowe, kolejność miejsc

### Cel

Tabela i miejsca klubów zgodne z etapem ligi.

### Kroki

1. W `competitions.json` zamień `carryPoints: true` na `carry: "all"` (dozwolone: `all`, `head-to-head`, `none`).
2. Czysta funkcja `leagueTable(leagueId, matches)` zwraca grupy z wierszami i miejscami ciągłymi. Statystyki grupy finałowej = mecze finałowe + to, co przenosi `carry` (`computeTeamStats` z filtrem).
3. `getLeagueTeams` i `getLeagueTeam` korzystają z tej funkcji (aside i kafelek miejsca poprawią się same).
4. `standings-tab.tsx`: jedna `StandingsTable` na grupę, nagłówki po angielsku: "Group A", "Group B", "Championship", "Promotion", "Relegation".

### Kryteria akceptacji

- [ ] West Silver przed finałem: Group A i Group B po 6 klubów, miejsca 1-6 w każdej.
- [ ] Po starcie finału: dwie tabele, miejsca ciągłe. Klub z dolnej grupy nie wyprzedza klubu z górnej.
- [ ] Przy `carry: "all"` punkty na starcie finału równe punktom po fazie zasadniczej.
- [ ] East Gold i tabele Nations wyglądają jak dziś.
- [ ] Sprawdzenie trzech wartości `carry` w `check-league-stages.ts`.

---

## 4. [LEAGUE] Strefy awansu i spadku

### Cel

Oznaczenia w tabeli wynikają z `movement`, a nie z "ostatniego miejsca".

### Kroki

1. Ujednolić `movement`: `ranks` to miejsca w całej lidze. Dziś `west-gold` ma `[11, 12]` przy `group: "relegation"`, a `east-silver` `[1, 2]` przy `group`. Usuń `group` i `stage` z wpisów, jeśli nic ich nie potrzebuje.
2. `positionBadgeClass` i `StandingsLegend` dostają strefy z danych. Awans potrzebuje własnego, semantycznego oznaczenia.
3. Legenda po angielsku: "Champion", "Runner-up", "3rd place", "Promotion", "Relegation".

### Kryteria akceptacji

- [ ] Spadek: East Gold 15-16, West Gold 11-12. Awans: East Silver 1-2, West Silver 1-2.
- [ ] Silver nie pokazuje spadku, Gold nie pokazuje awansu.
- [ ] Zmiana `ranks` w danych zmienia widok bez zmian w kodzie.
- [ ] Bez kolorów na sztywno.

---

## 5. [LEAGUE] Ranking klubów uwzględnia fazę finałową

### Cel

`getTemporaryClubRanking` zwraca wynik dopiero po całym sezonie ligowym i w kolejności końcowej (mistrz West Gold to zwycięzca grupy Championship).

### Kroki

1. Sprawdzanie kompletności obejmuje też `LEAGUE_FINAL_FIXTURES`.
2. Kolejność lig bierz z `leagueTable` zamiast własnego sortowania.

### Kryteria akceptacji

- [ ] Po samej fazie zasadniczej: `pending`.
- [ ] Po finale kolejność zgodna z tabelami w UI.
- [ ] `scripts/test-tournaments.ts` przechodzi.
