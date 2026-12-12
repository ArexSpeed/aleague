# [FEATURE] Strona meczu Nation Fours i Pairs: widoki jak w meczach ligowych

Dotyczy meczów `nation-fours-*`, `nation-junior-fours-*`, `nation-pairs-final`, `nation-junior-pairs-final` (strona `/speedway/matches/<id>`, kod w `sports/speedway/views/matches/team-event/`).
Po każdym zadaniu: `pnpm typecheck && pnpm lint && pnpm build`. Skrypty testowe: `pnpm dlx tsx scripts/<plik>.ts` (tsx nie jest zależnością projektu, nie dodawać go). Bez nowych zależności i zmian w schemacie bazy. Reguły projektu: `AGENTS.md` (Base UI, `render` zamiast `asChild`, `cn` z paczki `cn`, semantyczne klasy kolorów, zależności tylko `app -> sports/<sport> -> components, lib`). Etykiety UI po angielsku.

## Po co ta zmiana

Strona meczu team event (4 drużyny w Fours, 8 par w Pairs) działa, ale wygląda inaczej niż mecz ligowy: Info nie ma podsumowania biegów ani punktów zawodników, Squads po starcie pokazuje tylko skład, Aside Points pokazuje ranking zamiast punktów drużyna po drużynie. Użytkownik nie widzi, kto ile zdobył w którym biegu. Celem jest ten sam układ co w lidze, tylko dla 4 (Fours) lub 8 (Pairs) drużyn zamiast 2.

## Stan wyjściowy (nie zmieniać)

- Model "team event" jest osobny od ligowego `Match` (`home`/`away`). Widok meczu liczy `sim/team-event/view.ts` (`buildEventMatchView`), typ `EventMatchView`. Strona czyta go przez `api/team-event-match.ts`.
- Silnik w `engine/v1/event/`. **Nie zmieniać** silnika, formatów (`formats.ts`), tabeli biegów ani zapisu. Fours ma tabelę 16 biegów + 4 nominowane (17-20), kaski wg drużyny (A red, B blue, C white, D yellow). Pairs ma 28 biegów + 2 dodatkowe (29, 30), kaski wg toru (A red, B white, C blue, D yellow).
- Zakładka Heats (`tabs/heats-tab.tsx`, `tabs/heat-card.tsx`) jest dobra i zostaje bez zmian. Aside `Heat` i `Rider` zostają.
- **Nie ruszać plików ligowych** w `views/matches/match/` (nie importować z nich logiki `Match`). Wolno ponownie użyć: `match/shared/run-chip.tsx` (`RunChip`), `match/shared/helmet.tsx` (`HelmetDot`, `HELMETS` ze stałymi kolorami kasków), `components/data/widget`, `components/table/*` (`TableHeader`, `TableRow`, `PositionBadge`, `PersonName`).

## Wzory do skopiowania (ligowe odpowiedniki)

| Nowy plik                           | Wzór                                                    |
| ----------------------------------- | ------------------------------------------------------- |
| `tabs/info/heat-summary.tsx`        | `views/matches/match/tabs/info/heat-summary.tsx`        |
| `tabs/info/event-stats-summary.tsx` | `views/matches/match/tabs/info/match-stats-summary.tsx` |
| `tabs/squad-table.tsx`              | `views/matches/match/tabs/squads/squad-table.tsx`       |
| `aside/points-panel.tsx` (zamiana)  | `views/matches/match/aside/points-panel.tsx`            |

## Decyzje (już podjęte)

- Sumy w Heat summary są w kolejności torów A-D, w pigułkach w kolorze kasku (`HELMETS[helmet].color` jako tło, `.text` jako tekst; biały kask z obramowaniem). W Fours kolor oznacza zawsze tę samą drużynę, w Pairs kolor wynika z toru w danym biegu.
- Heat summary i General stats pokazują się od pierwszego rozegranego biegu (nie dopiero po końcu meczu).
- Punkty taktyczne: mnożnik w obu formatach to 1, więc chipy nie mają osobnego oznaczenia.
- Pairs używa tego samego kodu co Fours: 8 drużyn to więcej sekcji w tej samej siatce.

---

## 1. Dane widoku: wyniki biegów zawodników i sumy

- ZAMIEŃ `sim/team-event/view.ts`, `scripts/check-team-event-view.ts`

W `EventRiderView` dodaj `runs: { heat: number; points: number; substitution: "normal" | "tactic" | null }[]`: lista startów zawodnika w kolejności biegów (z biegów nominowanych i dodatkowych też). Źródło to rozegrane biegi (`EventPlayedHeat.riders`), zawodnik w biegu to `riderId`, więc zmiana liczy się temu, kto faktycznie jechał.

W `EventHeatView` dodaj `totals: (number | null)[]`: dla każdego startu (kolejność torów) suma punktów jego drużyny po tym biegu (`EventPlayedHeat.teamPoints` narastająco). `null` dla nierozegranego biegu lub startu bez znanej drużyny (bieg czekający na ranking).

Nowy czysty helper w `sim/team-event/view.ts`: `eventFastestHeat(match: EventMatchView): { heat: number; time: number; winner: EventStartView } | null` (najkrótszy `winnerTime` wśród rozegranych biegów, zwycięzca to start z `position === 1`).

Gotowe gdy: skrypt sprawdza, że dla każdego zawodnika suma `runs[].points` równa się `points` i liczba `runs` równa się `rides`, że `totals` ostatniego rozegranego biegu równa się punktom z `standings` (dla drużyn z tego biegu) i że `eventFastestHeat` zwraca `null` bez rozegranych biegów. Skrypt sprawdza Fours (`nation-fours-semi-1`) i Pairs (`nation-junior-pairs-final`).

## 2. Info: Heat summary

- NOWY PLIK `views/matches/team-event/tabs/info/heat-summary.tsx`

Widget `Heat summary` (ikona `Flame`, hint `N heats · tap a heat for details`). Wiersz na rozegrany bieg: numer w `PositionBadge`, obok sumy `a:b:c:d` w pigułkach (kolejność torów, kolor kasku danego startu, wartości z `heat.totals`), potem zawodnicy wg miejsca: `HelmetDot`, imię (na telefonie inicjał), nazwisko i `(punkty)`. Klik w numer lub sumy otwiera Aside `Heat` (`buildEventHref(params, { panel: "heat", heat: number })`), klik w zawodnika Aside `Rider` (`riderHref`). Nie pokazuj wyniku biegowego typu `3:2` (to liga, tu go nie ma).

Układ: szeroki ekran jedna linia, telefon sumy po lewej i zawodnicy 2x2 po prawej (jak w lidze).

Gotowe gdy: widok pokazuje wiersz na każdy rozegrany bieg, sumy rosną zgodnie z tabelą drużyn, w Fours kolor pigułek odpowiada drużynie A-D, a w Pairs torowi.

## 3. Info: General stats i złożenie zakładki

- NOWY PLIK `views/matches/team-event/tabs/info/event-stats-summary.tsx`
- ZAMIEŃ `views/matches/team-event/tabs/info-tab.tsx`

Widget `General stats` (hint `Match report`): kafel `Fastest heat` z `eventFastestHeat` (jak w lidze: `Heat N · Nazwisko` i czas w sekundach). Pod nim sekcja na drużynę w siatce `lg:grid-cols-2`: nagłówek (kolor lub logo narodu, nazwa, `N pts`), potem linie zawodników `numer. nazwisko (punkty po przecinku) suma`, tylko zawodnicy z co najmniej jednym startem. Linia prowadzi do Aside `Rider`.

W `info-tab.tsx` zostaje obecny nagłówek z kafelkami i sekcja Result/Draw, a pod nimi `HeatSummary` i `EventStatsSummary` (gdy `match.heatsPlayed > 0`). Zdanie z linkami "See all heats or the points of the riders" pokazuj tylko przed pierwszym biegiem.

Gotowe gdy: po pierwszym biegu Info pokazuje Heat summary i General stats, przed pierwszym biegiem jak dotąd.

## 4. Squads: tabela punktowa jak w lidze

- NOWY PLIK `views/matches/team-event/tabs/squad-table.tsx`
- ZAMIEŃ `views/matches/team-event/tabs/squads-tab.tsx`

Przed biegiem 1 zostaje obecny edytor składu (`tabs/lineup-sheet.tsx`, `TeamLineup`). Od biegu 1 skład jest zablokowany (`match.heatsPlayed > 0`) i każda drużyna dostaje `SquadTable`: sekcja `rounded-2xl border border-line p-2`, nagłówek z logo narodu (`TeamLogo`), nazwą, `Team A` / `Pair 3` i odznaką `N pts`, potem `TableHeader` z kolumnami `# Rider 1..N PTS` i `TableRow` na zawodnika (`PositionBadge` z numerem koszulki, `PersonName`, `RunChip` na start, suma). Wiersz klika się do Aside `Rider` (`riderHref`), zaznaczony gdy `params.rider` zgadza się z zawodnikiem.

Liczba kolumn to maksimum z liczby startów w składzie (Fours 5, Pairs do 8). Zawodnik rezerwowy, który nie jechał, ma kreski i `0`. Dane z `EventRiderView.runs` (zadanie 1).

Układ: siatka `xl:grid-cols-2`, na telefonie sekcje pod sobą.

Gotowe gdy: po biegu 1 Squads pokazuje tabelę punktową dla 4 (Fours) lub 8 (Pairs) drużyn i nie ma już edytora, a przed biegiem 1 edytor działa jak dotąd.

## 5. Zakładka Table zamieniona na Stats

- ZAMIEŃ NAZWĘ `tabs/table-tab.tsx` na `tabs/stats-tab.tsx`: `git mv sports/speedway/views/matches/team-event/tabs/table-tab.tsx sports/speedway/views/matches/team-event/tabs/stats-tab.tsx`
- ZAMIEŃ `event-params.ts`, `event-view.tsx` i wszystkie miejsca, które linkują do `tab: "table"` (`grep -rn '"table"' sports/speedway/views/matches/team-event`)

Treść zakładki bez zmian, komponent przemianowany z `TableTab` na `StatsTab`. W `EVENT_TABS` wpis `{ id: "table", label: "Table" }` zamień na `{ id: "stats", label: "Stats" }`. Stary adres `?tab=table` ma otwierać `stats` (mapowanie w parsowaniu parametrów), żeby stare linki działały.

Gotowe gdy: zakładki to `Info, Squads, Heats, Stats`, Stats pokazuje to, co wcześniej Table.

## 6. Aside: Points jak w lidze

- ZAMIEŃ `views/matches/team-event/aside/points-panel.tsx`

Sekcja na drużynę (4 w Fours, 8 w Pairs): nagłówek z kropką koloru drużyny (`ColorDot`) i nazwą, po prawej `N pts` (przed meczem `–`); pod nim zawodnicy: numer w kwadracie, skrócona nazwa wielkimi literami, chipy `RunChip compact` z punktami biegów i po prawej odznaka z sumą. Klik w zawodnika otwiera panel `Rider`. Źródło: `match.teams`, `match.riders` (`runs`).

Dotychczasowa zawartość Points (ranking drużyn i ranking zawodników) przechodzi do nowego panelu Stats (zadanie 7), nie ginie.

Gotowe gdy: Aside Points wygląda jak ligowy, ale z 4 lub 8 sekcjami.

## 7. Aside: zakładka Stats

- NOWY PLIK `views/matches/team-event/aside/stats-panel.tsx`
- ZAMIEŃ `event-params.ts` (`EVENT_PANEL_TABS`), `aside/event-aside.tsx`

`StatsPanel` zawiera to, co wcześniej było w Points: sekcję `Teams` (miejsce, nazwa narodu z literą drużyny, punkty, w nagłówku `Final` lub `Provisional` albo `Not ridden yet`) i sekcję `Riders` (wszyscy zawodnicy meczu posortowani malejąco wg punktów, remis wg drużyny i numeru, kolumny `RIDER NAT HTS PTS`). Przenieś kod z obecnego `points-panel.tsx` bez zmian zachowania. `EVENT_PANEL_TABS` ma kolejność `Points, Rider, Heat, Stats`. Domyślny panel nadal `points`.

Gotowe gdy: Aside ma cztery zakładki, a Stats pokazuje ranking drużyn i ranking zawodników.

## 8. Weryfikacja końcowa

- `pnpm typecheck && pnpm lint && pnpm build`.
- Skrypty: `check-team-event-view.ts` (z zadania 1), `check-team-event-match.ts`, `check-event-stats.ts`.
- Ręcznie: mecz Fours (np. `nation-fours-semi-1`) i Pairs (`nation-pairs-final`) rozegrany od biegu 1 do końca, na telefonie i desktopie. Sprawdź Info, Squads przed i po biegu 1, Stats i wszystkie panele Aside. Przed biegiem 1 nic nie może się zepsuć (puste stany).

## Poza zakresem

Silnik i tabele biegów, Heats i panele Aside `Heat` i `Rider`, widoki ligowe, Nations Aside narodu i Stats rozgrywek, zmiany zawodników, zapis do bazy.
