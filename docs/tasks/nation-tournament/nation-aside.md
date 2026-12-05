## [FEATURE] Nations: Aside z selektorem Competition na wspólnym TeamPanel

### Cel

Aside w Competitions dla `kind=nation` wygląda i działa jak aside ligi i pucharu: nagłówek, selektor **Competition** (tylko rozgrywki Nations), taby Stats / Games / Riders / Details. Użytkownik sam wybiera, z której rozgrywki (League, Junior, Games, 4Teams, Pairs) widzi dane narodu. Brak danych to pusty stan, nie `null` i nie błąd.

### Kontekst

- Dziś `league/aside/league-aside.tsx` dla `kind=nation` renderuje osobny `nations/nation-team-panel.tsx` (własny nagłówek, własne taby, brak selektora). Klub używa `shared/aside/team-panel.tsx`, który ma `LinkSelect` "Competition" zasilany z `CLUB_STATS_SOURCES` (`competitions-config.ts`) i parametru URL `source`.
- `NationTeamPanel` bierze rozgrywki z parametru `competition` filtra u góry strony, więc Aside i master są sztywno sprzężone.
- `getNationTeam()` zwraca tabelę z zerami (`emptyTeamStats()`), `getNationRiders()` zwraca wszystkich zawodników narodu (juniorzy: wiek <= `NATION_JUNIOR_MAX_AGE` = 21).
- Dla `competition=4teams` i `pairs` `getLeagueAside()` zwraca `detail: null`.
- `TeamPanel` jest typowany na `ClubStatsSource` (`"league" | "cup"`), a `getClubPanelData()` ma `LOADERS: Record<ClubStatsSource, ...>` (exhaustive).
- Nazewnictwo: kod `4teams`, dokument `fours`.
- Specyfikacja: `docs/competitions/nations.md`.

### Zakres

- konfiguracja źródeł Aside dla Nations obok `CLUB_STATS_SOURCES`
- uogólnienie `shared/aside/team-panel.tsx` (selektor dostaje listę opcji, nie zna `ClubStatsSource`)
- loader danych narodu w `api/` zwracający ten sam kształt co `ClubPanelData`
- przełączenie `getLeagueAside()` (gałąź nation) na wspólny `TeamPanel`, usunięcie `NationTeamPanel`
- skrypt `scripts/check-nation-panel.ts`

### Poza zakresem

Zmiany wyglądu `TeamPanel`, wybór składu (zadanie 3), strona meczu (zadanie 2), realne wyniki i tabele Nations (do czasu symulacji same zera), `formatBilans` / `winRate` / `getRowStats`.

### Kroki

**Krok 1: rozpoznanie i konfiguracja (bez zmiany wyglądu)**

1. **Rozpoznanie (bez zmian w kodzie).** `grep -rn "NationTeamPanel\|getNationTeam\|getNationRiders\|getNationTeamFixtures\|CLUB_STATS_SOURCES\|ClubStatsSource\|4teams"` i lista miejsc. Potwierdź w PR: czy `source` jest dziś używany przy `kind=nation`, gdzie `competition` jest czyszczone przy zmianie `kind`, czy `TeamStats` używa `showLeaguePoints` tylko dla ligi klubowej, co dokładnie renderuje Stats ligi dla `kind=nation` (podejrzenie: `StatsTab` nie rozgałęzia się po `nation`, więc może pokazywać statystyki klubów; sprawdź w przeglądarce i opisz, bez naprawiania tutaj).
2. **Nazwa `4teams` → `fours`.** Wyrównaj do dokumentu w `competitions-config.ts` (`NATION_GROUPS`), `league/search-params.ts` (`SUB_FILTERS`, `competition` union, `pickOne`), `league-view.tsx`, `league-aside.tsx`. Stare wartości w URL (`?competition=4teams`) mają spaść do domyślnej bez błędu (jak każda nieznana wartość). Decyzja do potwierdzenia poniżej.
3. **Źródła Aside dla Nations.** W `competitions-config.ts` dodaj `NATION_STATS_SOURCES = ["league", "junior", "games", "fours", "pairs"]` i etykiety `League`, `Junior`, `Games`, `4Teams`, `Pairs` (wzór: `CLUB_STATS_SOURCES` i `CLUB_STATS_SOURCE_LABELS`). Typ `AsideSource = ClubStatsSource | NationStatsSource`.
4. **Parametr `source` per rodzaj.** W `league/search-params.ts`: dla `kind=nation` `source` jest walidowany z `NATION_STATS_SOURCES`, a gdy go brak, domyślnie równa się `competition` mastera (wejście w Junior pokazuje Aside Junior). Dla `kind=league` bez zmian (`CLUB_STATS_SOURCES`, domyślnie `league`). `buildLeagueHref` zapisuje `source` tylko gdy różni się od domyślnego dla danego rodzaju. Zmiana `kind` czyści `source`.

**Krok 2: uogólnienie TeamPanel (czysty refaktor)**

5. **`TeamPanel` bez wiedzy o klubach.** Zamiast `source: ClubStatsSource` dostaje `source: string` i `sources: readonly { id: string; label: string }[]`, a `hrefFor` przyjmuje `{ panel?, source? }`. Warunki zależne od ligi (`showLeaguePoints`, `countLabel` "rounds" vs "matches") przejdź na jawne propsy z domyślnymi wartościami zachowującymi dzisiejsze zachowanie. Liga i puchar przekazują `CLUB_STATS_SOURCES`, wygląd bez zmian.
6. **Brak regresji.** Aside ligi i pucharu renderują się identycznie (ręcznie: Gold West, Cup, zmiana Competition, zmiana tabów, `venue` w Riders).

**Krok 3: dane narodu i przełączenie Aside**

7. **Loader.** `getNationPanelData(nationCode, source, parts)` w `api/nation-panel.ts` (NOWY PLIK), ten sam kształt co `ClubPanelData` (`place`, `stats`, `riders`, `games`) i te same `parts` (`riders`, `games`) ładowane tylko dla otwartego taba. Mapowanie:
   - `league`, `junior`: miejsce i statystyki z tabeli Nations (dziś zera, miejsce `–`), mecze z `getNationTeamFixtures`, etykieta `R<matchday>`;
   - `games`: mecze z `getNationTeamFixtures(..., "games")`, etykieta z id (`G1`-`G3`, `SF`, `3rd`, `Final`);
   - `fours`, `pairs`: puste (`place: "–"`, brak meczów, brak zawodników), bez rzucania wyjątków;
   - `riders`: `junior` tylko wiek <= 21; pozostałe wszyscy zawodnicy narodu (po zadaniu 3 skład reprezentacji).
   Naród rozpoznawaj z kontekstu rozgrywek (`competition` / prefiks `nation-`), nie szukając go w klubach.
8. **Przełączenie.** W `getLeagueAside()` gałąź `nation` renderuje `TeamPanel` z `NATION_STATS_SOURCES`, bez `return { detail: null }` dla `fours` i `pairs` (nagłówek, selektor, taby i pusty stan "No matches yet"). Nagłówek narodu (ikona, nazwa, kod) jak dziś.
9. **Sprzątanie.** `git rm views/competitions/nations/nation-team-panel.tsx`, gdy nic go nie importuje. Linki do meczów przez `Link` (nie `<a>`), jak w `TeamGames`.
10. **Skrypt `scripts/check-nation-panel.ts`.** Na danych z `data/season` (bez `api/*`): dla każdego z 8 narodów i każdego źródła `league`, `junior`, `games` liczba meczów zgadza się z liczbą fixtures narodu w danych (z JSON, bez zahardkodowanych liczb: dziś 14, 14 i 5), `fours` i `pairs` zwracają 0 meczów bez wyjątku, juniorzy w `junior` mają wiek <= 21 i są podzbiorem zawodników narodu, żaden zawodnik nie należy do dwóch narodów. Funkcje do testowania wyciągnij do `sim/nation-panel.ts` (czyste), a `api/nation-panel.ts` niech je tylko wywołuje.

### Kryteria akceptacji

- [ ] `pnpm typecheck && pnpm lint && pnpm build` przechodzą
- [ ] `pnpm dlx tsx scripts/check-nation-panel.ts` przechodzi
- [ ] Aside w `kind=nation` ma selektor Competition z opcjami League, Junior, Games, 4Teams, Pairs, a zmiana opcji nie zmienia taba mastera
- [ ] `?competition=4teams` w URL nie powoduje błędu
- [ ] Wejście w Nations > Junior pokazuje domyślnie Aside Junior, a wybór innej opcji zostaje po odświeżeniu (URL)
- [ ] 4Teams i Pairs pokazują pusty stan, nie znikający panel
- [ ] Aside ligi i pucharu bez zmian wyglądu i zachowania
- [ ] `nation-team-panel.tsx` usunięty, brak importów ze ścieżek `league/aside/` w `cup/` i `nations/`
- [ ] Brak zmian w schemacie bazy i nowych zależności

### Decyzje otwarte

- `fours` (jak w dokumencie, rekomendacja) czy zostawić `4teams` w kodzie i poprawić dokument.
- Czy `source` w Aside ma być niezależny od `competition` mastera (rekomendacja: tak, jak w klubie, z domyślną wartością z mastera), czy zawsze z nim sprzężony.
- Czy pokazywać wszystkie 5 opcji (rekomendacja, spójnie z "puste stany wszędzie"), czy tylko te z danymi (League, Junior, Games).
- Dla Games: czy Stats pokazuje tabelę grupy narodu (po wynikach), czy na razie zera.