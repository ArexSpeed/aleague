# aleague: sezon 3 i strona Season Summary (żużel)

Kontekst i zadania dla nowych czatów. Po każdym ukończonym kroku odhacz go tutaj.

## Jak pracować

- Odpowiadaj po polsku; widoki i etykiety UI po angielsku.
- Małe kroki. Kod do skopiowania oznaczaj NOWY PLIK / ZAMIEŃ / DOPISZ, przeniesienia podawaj jako `git mv`.
- Nic nie wypychaj na GitHub: repo jest tylko do podglądu, kod podawaj w czacie.
- Przed pisaniem kodu przeczytaj `AGENTS.md` i pliki z `docs/` dotyczące zadania.
- Sprawdzenie zmian: `pnpm typecheck && pnpm lint && pnpm build`.

## Cel

Strona `/speedway/season-summary`, tylko dla ownera:

1. Status wszystkich rozgrywek sezonu i medaliści.
2. `End season` (aktywny, gdy wszystko rozegrane): zapisuje History i blokuje sezon.
3. `Start new season`: awanse i spadki, wiek i skille, przeniesienia, grupy, terminarze, kadry.

## Stan wyjściowy

Gotowe i do użycia:

| Co                                                            | Gdzie                                                    |
| ------------------------------------------------------------- | -------------------------------------------------------- |
| Archiwum sezonu (miejsca, medale, `complete`), czysta funkcja | `sim/archive/build.ts`                                   |
| Awanse, wiek i skille, grupy, przeniesienia                   | `sim/season-change/*`                                    |
| Kadry narodowe na nowy sezon                                  | `sim/season-change/squads.ts`, `scripts/carry-squads.ts` |
| Terminarze ligowe                                             | `scripts/build-fixtures.ts`, `sim/schedule.ts`           |
| Puchar, turnieje, Individual, GP                              | terminarze powstają z definicji i seeda, bez plików      |
| Owner                                                         | `requireOwner()`, `ownerOff()`, `useIsOwner()`           |
| Wyniki rozdzielone po sezonie                                 | kolumna `season_id`                                      |

Problemy do rozwiązania:

1. **Zapis plików.** History i sezon to pliki JSON importowane z repo. Na Vercelu przycisk nie może ich zmienić.
2. **Sezon na sztywno.** `CURRENT_SEASON_ID` to stała, a `data/season.ts` buduje dane przy imporcie (importują go 53 pliki w `sports/`, `app/`, `components/`, `lib/`).
3. **Edycje zawodników.** Zmiany skilli, transfery i nowi zawodnicy są w Supabase (`roster-season-2-*`). `build-season-2.ts` czyta tylko `riders.json`, więc by je zgubił.
4. **`build-season-2.ts` nie zadziała dla sezonu 3.** Podmienia teksty `cup-s1`, `"defender": null`, puste `previousTop`, których w `season-2` już nie ma.
5. **`build-archive.ts`** ma na sztywno `seasonId: "season-1"`.
6. **History sezonu 2** nie istnieje (`HISTORY_SEASON_IDS = ["1"]`).
7. **Nation Games** (`nation-games.json`) są kopiowane bez zmian, grupy nie wynikają z tabeli poprzedniego sezonu.

## Decyzje

| Temat            | Decyzja                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- |
| Gdzie zapisywać  | Nowa tabela `aleague.speedway_seasons`: `season_id`, `status` (`active` / `closed`), `files` jsonb, `history` jsonb |
| Sezony 1 i 2     | Pliki zostają w repo; od sezonu 3 dane w bazie                                                                      |
| Bieżący sezon    | Z bazy; bez wiersza fallback `season-2`                                                                             |
| Po `End season`  | Brak symulacji, edycji i `Reset season`                                                                             |
| Cofnięcie startu | Dopóki sezon 3 nie ma wyników: powrót na `season-2`                                                                 |
| Emerytury        | Brak                                                                                                                |
| Juniorzy         | Klub z mniej niż 3 juniorami dostaje nowych, 16 lat; nazwiska i skille do edycji w `Riders`                         |
| Transfery        | Ręcznie w `Teams > Riders` po starcie, przed pierwszym meczem                                                       |
| Nation Games     | Grupy z tabeli Nation League: A = 1, 4, 5, 8; B = 2, 3, 6, 7                                                        |

Praca na branchu `prepare-season3`.

## Widok Summary

Zakładki na Home: `Overview` i `Summary` (tylko owner). `/speedway/season-summary` należy do sekcji Home w nawigacji. Gość dostaje 404.

| Competition | Progress     | Status      | Gold | Silver | Bronze |
| ----------- | ------------ | ----------- | ---- | ------ | ------ |
| East Gold   | 30/30 rounds | Finished    | ...  | ...    | ...    |
| West Gold   | 28/32 rounds | In progress | –    | –      | –      |

- Grupy wierszy: League, Cup & SuperCup, Tournaments, Nations, Individual.
- Rundy w ligach: East Gold 30, West Gold 32 (22 + 10), East Silver 20 (14 + 6), West Silver 20 (10 + 10).
- Na telefonie medaliści pod nazwą rozgrywek.
- Nad tabelą: `Season 2 · 41/44 finished` (liczby przykładowe) i przycisk akcji.

## Zadania

### Etap 0: zabezpieczenie (przed zmianami w kodzie)

- [x] 0.1 `pnpm dlx tsx --env-file=.env.local scripts/export-season.ts --season season-2`
- [x] 0.2 `git tag season-2`

### Etap 1: strona Summary, tylko odczyt

- [ ] 1.1 Route `app/(app)/[sport]/season-summary/page.tsx`, `SummaryView` w `SportModule`, ochrona ownera
- [ ] 1.2 Zakładki Home i podświetlenie nawigacji
- [ ] 1.3 `sim/season-summary/status.ts`: rozegrane / wszystkie dla każdej rozgrywki (czysta funkcja)
- [ ] 1.4 Tabela statusu
- [ ] 1.5 Medaliści z `buildSeasonArchive`
- [ ] 1.6 `scripts/check-season-summary.ts`

Efekt: widać, czy sezon 2 jest naprawdę kompletny.

### Etap 2: stan sezonu i blokada

- [x] 2.1 SQL: tabela `speedway_seasons`, RLS, uprawnienia dla `service_role` (tylko schemat `aleague`)
- [x] 2.2 `sim/season-store.ts`: odczyt i zmiana statusu
- [x] 2.3 Blokada zapisów dla `closed` w `results-store.ts` (jedno miejsce dla wszystkich akcji)
- [x] 2.4 Ukrycie narzędzi symulacji i edycji w zamkniętym sezonie

### Etap 3: budowanie History jako czyste funkcje

- [x] 3.1 `sim/season-end/`: logika z `build-league-history.ts`
- [x] 3.2 To samo dla `build-competitions-history.ts`
- [x] 3.3 To samo dla `build-club-history.ts` i `build-rider-history.ts`
- [x] 3.4 Skrypty zostają jako cienkie wywołania; `seasonId` z parametru
- [x] 3.5 Kontrola: pliki sezonu 1 zbudowane ponownie z backupu są takie same jak w repo

### Etap 4: End season

- [x] 4.1 History czyta sezon 1 z repo, kolejne z bazy (`league-history`, `competition-history`, `rider-profile`, `history.ts`)
- [x] 4.2 Lista sezonów History dynamiczna (`HISTORY_SEASON_IDS`, `search-params`, id `s2-...`)
- [x] 4.3 Server action `endSeason`: `requireOwner`, ponowna kontrola kompletności, budowa, zapis, status `closed`
- [x] 4.4 Przycisk `End season` z potwierdzeniem
- [ ] 4.5 Kontrola: History sezonu 2 (tabele, mecze, zawodnicy) zgodna z aplikacją sprzed zamknięcia

### Etap 5: sezon ładowany z bazy (największa zmiana)

- [x] 5.1 Przegląd 53 importów i stałych liczonych przy imporcie (`FIXTURE_BY_ID`, `NATION_BY_CODE`, `CLUB_BY_ID`, ...)
- [x] 5.2 `data/season.ts`: budowanie danych funkcją z plików sezonu
- [x] 5.3 Ładowanie bieżącego sezonu z bazy, cache w pamięci per `season_id`
- [x] 5.4 Zamiana stałej `CURRENT_SEASON_ID` (wyniki, seed, roster, linki, Teams)
- [x] 5.5 Kontrola: sezon 2 działa jak przed zmianą

### Etap 6: Start new season

- [x] 6.1 `sim/season-change/build-next.ts`: poprzednie pliki + zawodnicy z edycjami + archiwum + numer sezonu -> nowe pliki. Ustawia pola JSON, nie podmienia tekstów
- [x] 6.2 Terminarze ligowe (logika z `build-fixtures.ts`, bez lig regionalnych)
- [x] 6.3 Seedy `season-N`, obrońca SuperCup, top 3 GP, grupy Nation Games
- [x] 6.4 Nowi juniorzy (16 lat) w klubach, które mają mniej niż 3
- [x] 6.5 Podgląd na stronie: awanse i spadki, zmiany skilli, juniorzy. Nic nie zapisuje
- [x] 6.6 Przycisk `Start new season`: zapis plików, przeniesienie kadr, przełączenie sezonu
- [x] 6.7 Kontrola (`check-season-change`, `check-season-build`) i cofnięcie startu

Ten sam numer sezonu i te same dane dają zawsze to samo losowanie, więc podgląd = zapis.

Kontrola budowania sezonu bez bazy: `pnpm dlx tsx scripts/check-season-build.ts`. Cofnięcie (`Undo season start`) działa do pierwszego wyniku nowego sezonu i usuwa też jego edycje zawodników i kadry.

### Później

- [ ] `Riders`: emerytura
- [ ] Następny sezon (4): zadanie na losowe transfery przed sezonem
- [ ] Kalendarz sezonu (dziś data startu jest na sztywno w `api/fixtures.ts` i `api/nations.ts`)
- [ ] Usunięcie terminarzy `regional-*`
