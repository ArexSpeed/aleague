# Zadanie: Grand Prix (GP) + eliminacje GP (GPE) + IMK z 3 do 5 turniejów

## Cel

Uzupełnić ostatni brakujący turniej indywidualny symulatora żużla. Dodajemy:

1. **GP** – cykl 8 turniejów, 16 stałych uczestników przez cały sezon, klasyfikacja generalna sezonu.
2. **GPE** – jeden turniej eliminacyjny do GP (o pozostałe miejsca, w pierwszym sezonie o 8).
3. Zwiększamy **IMK z 3 do 5 turniejów**.
4. W ostatnim rzędzie filtrów (ARK, MON, CEL itd.) dodajemy dwie opcje: **GPE** i **GP**. Obie działają dla **Junior / Open** tak jak istniejące opcje.

Stadiony GP uzupełnię później – w kodzie mają być placeholdery (patrz krok 2).

## Kontekst projektu

- Next.js 16 (App Router, TS strict, Zod, pnpm, **bez** `src/`), symulator „aleague".
- Kod sportu: `sports/speedway/` (`api/`, `sim/`, `views/`, `types/`, `data/`, `mocks/`).
- Reguły w `AGENTS.md` (obowiązują w całości), w szczególności:
  - Base UI, `render` zamiast `asChild`; `cn` z paczki `cn` (re-export w `lib/utils.ts`).
  - Kolory tylko semantyczne klasy (`bg-surface`, `text-fg`, `border-line`, `bg-brand`…), zero hardkodowanych kolorów.
  - Zależności tylko `app -> sports/<sport> -> components, lib`; sporty nie importują się nawzajem.
  - Typy jako schematy Zod w `types/`, typy TS z nich wyprowadzone.
  - Dane tylko z `mocks/` przez `api/` (funkcje zwracające Promise).
  - Stan linkowalny (zakładka, filtr) żyje w URL, nie w Zustand.
  - Nowy ekran = nowy folder w `sports/speedway/views/`, złożony z klocków `components/`.
- Next 16 ma zmiany łamiące – w razie wątpliwości czytaj `node_modules/next/dist/docs/`.
- Komendy końcowe: `pnpm typecheck && pnpm lint && pnpm build`.
- Skrypty testowe: `pnpm dlx tsx scripts/<plik>.ts`. **tsx nie jest zależnością projektu – nie dodawać go.**

## Zasady pracy

- Pracuj małymi krokami, po każdym kroku zatrzymaj się na krótkie podsumowanie.
- Kod do wklejenia oznaczaj: **NOWY PLIK** / **ZAMIEŃ** / **DOPISZ**. Przeniesienia plików podawaj jako komendy `git mv`.
- **Nic nie pushuj na GitHub** (kopia repo służy tylko do podglądu). Kod podawaj w czacie do wklejenia.
- Odpowiedzi po polsku; etykiety i nazwy widoków w UI po angielsku.

## Zasady biznesowe

### Kwalifikacja do GP (16 stałych uczestników na cały sezon)

**Sezon kolejny (jest poprzedni sezon GP):**

| Miejsca | Źródło                                                                                                    |
| ------- | --------------------------------------------------------------------------------------------------------- |
| 3       | 3 najlepszych zawodników klasyfikacji generalnej GP z poprzedniego sezonu                                 |
| 8       | 8 mistrzów z krajowych turniejów indywidualnych (te rozgrywki są już zapisane jako jedna pozycja na kraj) |
| 5       | najlepsi z GPE (GPE jedzie 16 zawodników: miejsca 2 i 3 z krajowych indywidualnych, czyli 8 krajów × 2)   |

**Pierwszy sezon (brak poprzedniego GP):** nie ma TOP 3, więc awansuje **8 mistrzów krajowych + 8 najlepszych z GPE** (miejsca 1–8 GPE). Żadnych seedów w `data/`.

**Uogólnienie (jedna funkcja obsługuje oba przypadki):** liczba miejsc z GPE nie jest stałą, tylko wynika z reguły „do 16 uzupełniamy z GPE". Czyli: weź `previousTop3` (w pierwszym sezonie pusta lista) + mistrzów, usuń duplikaty, a brakujące do 16 miejsca uzupełnij z klasyfikacji GPE od góry.

**Dublowanie miejsc:** jeśli ktoś z TOP 3 poprzedniego sezonu jest jednocześnie mistrzem kraju, jego miejsce „z TOP 3" nie jest wolne. Zamiast niego awansują kolejni z GPE: najpierw 6., potem 7., a przy trzech nakładkach nawet 8. miejsce. Ogólnie: zawsze 16 różnych zawodników; z klasyfikacji GPE bierzemy od góry tylu, ilu brakuje, **pomijając każdego, kto już ma miejsce z innego źródła**.

**Wyjątek juniorów (GP Junior):** miejsce z TOP 3 poprzedniego sezonu zachowuje tylko ten, kto w momencie budowy składu nadal jest juniorem (wiek ≤ `JUNIOR_MAX_AGE`, czyli 21). Zawodnik, który przekroczył wiek juniora, traci miejsce, a jego miejsce dostaje kolejny z GPE (jak przy dublowaniu miejsc: pomijamy zakwalifikowanych, bierzemy od góry). Dotyczy tylko `previousTop`; w GP Open wiek nie ma znaczenia. Kod: `canRidePreviousTop` w `sim/grand-prix/qualify.ts`, wywołanie w `computeField` w `api/grand-prix.ts`. Skład 16 zapisuje się przy starcie rundy 1, więc po zmianie reguły (lub wieku) trzeba zresetować sezon GP danej kategorii: Test tools > `Reset GP season (junior|open)` (usuwa rundy i zapisany skład, GPE zostaje).

### Format rundy GP (każda z 8 rund)

- **20 biegów, każdy z każdym** – tabela biegowa taka sama jak w istniejących turniejach indywidualnych (16 zawodników, 4 w biegu).
- **Półfinały:**
  - półfinał 1: miejsca **1, 4, 5, 8** z tabeli po 20 biegach,
  - półfinał 2: miejsca **2, 3, 6, 7**.
- **Finał:** awans 2 najlepszych z każdego półfinału (4 zawodników).
- Klasyfikacja rundy: 1–4 finał, 5–8 przegrani półfinałów, 9–16 wg tabeli po 20 biegach.

### Format GPE

- **Tylko 20 biegów** (każdy z każdym, 16 zawodników), **bez półfinałów i finału**.
- Klasyfikacja końcowa 1–16 = tabela po 20 biegach (z tymi samymi tie-breakami co w istniejących turniejach indywidualnych). Z tej klasyfikacji pobieramy awansujących do GP.
- Uczestnicy: miejsca 2 i 3 z krajowych turniejów indywidualnych (8 krajów × 2 = 16).

### Punktacja klasyfikacji generalnej GP (za każdą rundę)

| Miejsce w rundzie | 1   | 2   | 3   | 4   | 5   | 6   | 7   | 8   | 9   | 10  | 11  | 12  | 13  | 14  | 15  | 16  |
| ----------------- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Punkty            | 20  | 18  | 16  | 14  | 12  | 11  | 10  | 9   | 8   | 7   | 6   | 5   | 4   | 3   | 2   | 1   |

Miejsca 1–4 to kolejność w finale, 5–8 przegrani półfinałów (wg tabeli po 20 biegach), 9–16 wg tabeli po 20 biegach. Tie-break klasyfikacji generalnej: więcej zwycięstw w rundach, potem lepszy wynik w ostatniej rundzie.

### Kalendarz sezonu (kolejność symulacji)

krajowe indywidualne → **GPE** → **GP runda 1…8**. Dla IMK: 5 rund zamiast 3. Wszystko osobno dla kategorii Junior i Open (Junior bierze zawodników z juniorskich krajowych itd.).

## Co jest do zrobienia – kroki

### Krok 0 – rozpoznanie (bez zmian w kodzie)

Zanim cokolwiek zmienisz, przeczytaj i opisz w 5–10 zdaniach, gdzie co jest:

- `docs/folder-structure.md`, `docs/screens/` (czy jest spec filtrów/turniejów),
- istniejący silnik turnieju indywidualnego w `sports/speedway/sim/` (tabela biegowa, półfinały, finał, tie-breaki) – ma być **reużyty**, nie kopiowany,
- gdzie jest definicja typów rozgrywek/turniejów (Zod w `types/`) i dane kalendarza (`data/`, `mocks/`),
- komponent ostatniego rzędu filtrów (ARK, MON, CEL…) i jak filtry trafiają do URL,
- skąd bierze się liczba rund IMK (szukaj hardkodu `3` w kalendarzu, klasyfikacji, widokach, mocks),
- jak zapisany jest wynik krajowych turniejów indywidualnych (czy da się wyciągnąć miejsca 1, 2, 3 per kraj i per kategoria Junior/Open).

Jeśli czegoś brakuje, zgłoś to przed krokiem 1.

### Krok 1 – typy (Zod) w `sports/speedway/types/`

- Dodaj rodzaje rozgrywek `gp` i `gpe` do istniejącego enuma/unii (obok IMK i pozostałych), razem z etykietami `GP`, `GPE`.
- Schemat `GpQualification`: lista 16 zawodników z polem `source` (`previous-top3` | `national-champion` | `gpe`) i opcjonalnie `gpeRank`.
- Schemat klasyfikacji generalnej GP (sezon): zawodnik, punkty, wyniki z poszczególnych rund, liczba zwycięstw (do tie-breaka).
- Pole opisujące format turnieju: runda GP = z fazą finałową, GPE = sama tabela 20 biegów (patrz krok 3.3), żeby nie rozgałęziać silnika po nazwie turnieju.
- Typy TS wyprowadź z `z.infer`.

### Krok 2 – dane w `sports/speedway/data/`

- Stałe: `GP_ROUNDS = 8`, `GP_RIDERS = 16`, `IMK_ROUNDS = 5`. **Bez** stałej „5 miejsc z GPE" – liczba miejsc z GPE wynika z uzupełniania do 16 (krok 3.1).
- Lista 8 stadionów GP jako **placeholdery** (np. `{ id: 'gp-1', name: 'TBD', city: null }`). UI ma radzić sobie z `null` (wyświetla `TBD`). Docelowo wymiana samych danych, bez zmian w kodzie.
- Tabela punktów rundy GP jako **jedna stała**: `GP_ROUND_POINTS = [20, 18, 16, 14, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]` (indeks = miejsce − 1).

### Krok 3 – logika w `sports/speedway/sim/`

1. **Czysta funkcja kwalifikacji** `qualifyGpRiders({ previousTop3, nationalChampions, gpeRanking })`:
   - `previousTop3` może być pustą listą (pierwszy sezon),
   - bierze `previousTop3` + `nationalChampions`, usuwa duplikaty (zachowaj źródło z pierwszeństwem: `previous-top3`, potem `national-champion`),
   - dobiera z `gpeRanking` od góry tylu zawodników, ilu brakuje do 16, pomijając wszystkich już zakwalifikowanych,
   - zwraca dokładnie 16 różnych zawodników z polem `source`; rzuca czytelny błąd, jeśli się nie da (za mało zawodników).
   - Pierwszy sezon nie wymaga osobnej ścieżki ani seedów: wystarczy `previousTop3 = []`, wtedy z GPE awansuje 8.
2. **GPE:** uruchom silnik turnieju indywidualnego na 16 zawodnikach (miejsca 2 i 3 z krajowych: 8 krajów × 2), **tylko faza 20 biegów**, klasyfikacja = tabela po biegach. Jeśli któryś kraj nie ma wyniku, zgłoś błąd, nie zgaduj.
3. **Runda GP:** ten sam silnik co GPE, plus półfinały 1-4-5-8 / 2-3-6-7 i finał top 2 z każdego półfinału. Jeśli istniejący silnik ma inny schemat półfinałów lub nie umie pominąć fazy finałowej, **sparametryzuj go** (np. `semifinalSeeding`, `knockout: false`), zamiast duplikować kod.
4. **Klasyfikacja sezonu GP:** sumowanie punktów z 8 rund według `GP_ROUND_POINTS`; tie-break: więcej zwycięstw w rundach, potem lepszy wynik w ostatniej rundzie.
5. **Kalendarz:** wstaw GPE po krajowych, a po nim 8 rund GP; IMK ma 5 rund. Wszędzie zamień hardkod `3` dla IMK na `IMK_ROUNDS`.
6. **TOP 3 poprzedniego sezonu** pobieraj z klasyfikacji generalnej GP poprzedniego sezonu, jeśli istnieje; jeśli nie, przekaż pustą listę.

### Krok 4 – API w `sports/speedway/api/` i mocks

- Funkcje (Promise): lista rund GP, szczegóły rundy (tabela biegowa, półfinały, finał), klasyfikacja generalna GP, lista zakwalifikowanych (z `source`), wynik GPE (tabela 20 biegów + klasyfikacja).
- Mocks w `mocks/` zgodne ze schematami Zod (walidacja `parse` na wyjściu API) – po jednym kompletnym przykładzie GPE i 1–2 rundach GP dla Junior i Open.

### Krok 5 – UI w `sports/speedway/views/`

- **Filtry:** w ostatnim rzędzie (ARK, MON, CEL…) dodaj opcje **GPE** i **GP**. Zachowaj istniejący komponent i mechanizm (stan w URL, `render` zamiast `asChild`). Junior/Open działają jak dotąd.
- Widok **GPE**: układ jak turniej indywidualny, ale bez półfinałów i finału (tabela biegowa + klasyfikacja 1–16), z oznaczeniem, kto awansował do GP.
- Widok **GP**: lista 8 rund (stadion `TBD` gdy brak), po wejściu w rundę tabela biegowa + półfinały + finał; zakładka z klasyfikacją generalnej; zakładka „Qualified" z 16 zawodnikami i źródłem kwalifikacji (etykiety po angielsku).
- Kolory wyłącznie semantyczne. Nowe klocki wspólne umieszczaj w `components/`, bez wiedzy o sporcie.

### Krok 6 – test logiki kwalifikacji

- `scripts/gp-qualification.ts` uruchamiany przez `pnpm dlx tsx scripts/gp-qualification.ts` (bez dodawania tsx do zależności).
- Scenariusze: (a) kolejny sezon bez nakładek → 3 + 8 + GPE 1–5; (b) 1 nakładka → GPE 1–6; (c) 2 nakładki → 1–7; (d) 3 nakładki → 1–8; (e) zawodnik z GPE już zakwalifikowany innym źródłem → pominięty, wskakuje następny; (f) **pierwszy sezon** (`previousTop3 = []`) → 8 mistrzów + GPE 1–8; (g) zawsze 16 unikalnych id.
- Dodatkowo: 8 rund GP → klasyfikacja ma 16 pozycji, punkty z tabeli się sumują, tie-break działa (remis punktowy rozstrzygnięty zwycięstwami w rundach, potem ostatnią rundą).

### Krok 7 – weryfikacja

- `pnpm typecheck && pnpm lint && pnpm build` bez błędów.
- Ręcznie: filtr GP/GPE dla Junior i Open, przejście po rundach, klasyfikacja, IMK pokazuje 5 rund, brak hardkodowanych `3`.

## Kryteria akceptacji

- Opcje **GPE** i **GP** są w ostatnim rzędzie filtrów i działają dla Junior i Open.
- Kwalifikacja daje zawsze 16 unikalnych zawodników według reguł z tabeli, łącznie z nakładkami (6., 7., 8. miejsce GPE) i z pierwszym sezonem (8 mistrzów + 8 z GPE).
- Runda GP: 20 biegów, półfinały 1-4-5-8 / 2-3-6-7, finał top 2 z półfinałów.
- GPE: tylko 20 biegów, klasyfikacja = tabela po biegach.
- Sezon GP ma 8 rund i klasyfikację generalną według tabeli 20-18-16-14-12-11-10-9-8-7-6-5-4-3-2-1; stadiony wyświetlają się jako `TBD`.
- IMK ma 5 turniejów w całej aplikacji.
- Brak duplikacji silnika turnieju (reużycie/parametryzacja), brak nowych zależności, reguły z `AGENTS.md` zachowane.
