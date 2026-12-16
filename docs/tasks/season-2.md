# aleague: sezon 2 (żużel)

Kontekst i zadania dla nowego czatu. Po każdym ukończonym kroku odhacz go tutaj.

## Jak pracować

- Odpowiadaj po polsku; widoki i etykiety UI po angielsku.
- Małe kroki. Kod do skopiowania oznaczaj NOWY PLIK / ZAMIEŃ / DOPISZ, przeniesienia podawaj jako `git mv`.
- Nic nie wypychaj na GitHub: repo jest tylko do podglądu, kod podawaj w czacie.
- Przed pisaniem kodu przeczytaj `AGENTS.md` i pliki z `docs/` dotyczące zadania.
- Sprawdzenie zmian: `pnpm typecheck && pnpm lint && pnpm build`.

## Projekt

- Symulator sportowy w przeglądarce. Teraz żużel, następne są skoki narciarskie.
- Repo: https://github.com/ArexSpeed/aleague (publiczne).
- Next.js 16 (App Router), TypeScript, Tailwind, shadcn (Base UI), Zustand, Zod, pnpm, bez `src/`. Supabase (docelowo Postgres + Drizzle), Vercel.
- Struktura: `docs/folder-structure.md`. Kod żużla w `sports/speedway/` (`api/`, `sim/`, `engine/`, `views/`, `types/`, `data/`).

## Stan przed sezonem 2

- Jedna tabela `aleague.speedway_sim_matches` (`fixture_id`, `attempt`, `data` jsonb), bez sezonu. Obsługa w `sim/results-store.ts`.
- Dane sezonu w `data/season-1/*.json`, ładowane w `data/season.ts`; `season-1` jest na sztywno także w innych plikach.
- Seed meczu to `fixtureId`, więc te same ID dałyby tę samą losowość.
- Tabele i kwalifikacje liczone są z wyników przy odczycie. Ranking klubów jest tymczasowy.
- `Reset season` czyści wyniki w całej tabeli (poza kadrami); brak logowania. Narzędzia włącza `SIM_TOOLS`.
- Egress Supabase: ponad 1 GB z 5 GB przy samym testowaniu. `readMatches()` pobiera wszystkie mecze z pełnymi biegami, bez cache.

## Zasady przejścia na sezon 2

- Sezon 1 rozegrany w całości (do potwierdzenia na eksporcie).
- Awanse i spadki według `movement` w `competitions.json`.
- Wiek +1. Junior: do 21 lat włącznie.
- Skille: do 23 lat od +1 do +4, 24-32 od -1 do +1, od 33 lat od -3 do 0.
- Bez emerytur i bez generowania nowych juniorów. Dodawanie zawodników i ewentualna emerytura w `Riders` to osobne zadania.
- Bez transferów (od sezonu 3).
- Medale za miejsca 1-3; medal drużynowy dostają wszyscy zawodnicy drużyny.
- Baza małymi krokami: `season_id` i `summary` w obecnej tabeli, pełne tabele później.
- Zasady i formaty zostają w JSON w repo; zawodnicy, kluby w sezonie, terminarze i wyniki docelowo w Supabase.

**Uwaga:** bez nowych juniorów w sezonie 2 jeden klub będzie miał 2 juniorów, a skład ligowy ma 3 miejsca juniorskie (6-8). `pickSquad` uzupełni lukę seniorem.

## Zadania

### Etap 0: zabezpieczenie

- [ ] 0.1 `SIM_TOOLS=false` na Vercelu i redeploy
- [ ] 0.2 `scripts/export-season.ts`: eksport tabeli do `backups/season-1/matches.json`
- [ ] 0.3 `git tag season-1`
- [ ] 0.4 Skrypt kontrolny: brakujące i niedokończone mecze we wszystkich rozgrywkach

### Etap 1: szybki cache

- [ ] 1.1 `cache()` na `readMatches`
- [ ] 1.2 Pomiar: rozmiar jednego odczytu i liczba odczytów na stronę

### Etap 2: skrót meczu

- [ ] 2.1 Pola `summary` na podstawie tego, czego używają tabele i statystyki
  - [ ] 2.1a `sim/match-summary.ts` (NOWY PLIK), `stats.ts` liczy ze skrótów lub pełnych meczów
  - [ ] 2.1b typy `MatchLike` w czystym kodzie tabel
  - [ ] 2.1c `scripts/check-summary.ts`: tabele ze skrótów = tabele z pełnych meczów
- [ ] 2.2 Kolumna `summary`, zapisywana razem z meczem
  - [ ] 2.2a SQL w Supabase (przed wdrożeniem kodu)
  - [ ] 2.2b `results-store.ts`: zapis, reset, `readSummaries`, `readSummariesByPrefix`
- [ ] 2.3 Uzupełnienie `summary` dla sezonu 1 (`scripts/backfill-summary.ts`, potem `--verify`)
- [ ] 2.4 Przełączanie odczytów
  - [ ] 2.4a liga (`api/league.ts`, `api/fixtures.ts`)
  - [ ] 2.4b puchar i SuperPuchar
  - [ ] 2.4c reprezentacje i akcje symulacji
  - [ ] 2.4d turnieje i kadry (statystyki zawodników)
- [ ] 2.5 Pełne `data` tylko dla otwartego meczu (`api/match.ts`), usunięcie `readMatches`

### Etap 3: zamknięcie sezonu 1

- [ ] 3.1 Format archiwum: tabele, drabinki, medale, statystyki, składy, wiek i klub zawodników
- [ ] 3.2 Skrypt liczący archiwum obecnym kodem
- [ ] 3.3 Zapis i kontrola mistrzów z aplikacją

Skończyć przed zmianą zawodników lub zasad.

### Etap 4: sezony w bazie i kodzie

- [ ] 4.1 `season_id` w tabeli (obecne wiersze: `season-1`), klucz `season_id` + `fixture_id`
- [ ] 4.2 Odczyt, zapis i reset tylko w obrębie sezonu
- [ ] 4.3 Sezon w seedzie meczu od sezonu 2 (sezon 1 bez zmian)
- [ ] 4.4 Jeden punkt wyboru sezonu zamiast importów `season-1`

### Etap 5: start sezonu 2 (najpierw podgląd, potem zapis)

- [ ] 5.1 Awanse i spadki
- [ ] 5.2 Wiek i skille
- [ ] 5.3 Przeniesienia z sezonu 1: top 3 GP, obrońca SuperCup, rozstawienie w pucharze, ranking klubów
- [ ] 5.4 Grupy, terminarze i kadry narodowe
- [ ] 5.5 Seed sezonu 2 do Supabase z cache po stronie serwera
- [ ] 5.6 Kontrola i przełączenie bieżącego sezonu

### Później

- [ ] Zakładka `History`
- [ ] Gotowe tabele i statystyki aktualizowane po meczu
- [ ] Wspólny cache po stronie serwera dla wyników
- [ ] Automatyzacja przejścia sezonu
- [x] `Riders`: dodawanie i edycja zawodników oraz transfery w bieżącym sezonie
- [ ] `Riders`: emerytura
- [ ] Transfery
