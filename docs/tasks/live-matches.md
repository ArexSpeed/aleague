# Live matches (automatyczne mecze)

Kontekst i zadania dla nowego czatu. Po każdym ukończonym kroku odhacz go tutaj.

## Jak pracować

- Odpowiadaj po polsku; widoki i etykiety UI po angielsku.
- Małe kroki. Kod do skopiowania oznaczaj NOWY PLIK / ZAMIEŃ / DOPISZ, przeniesienia podawaj jako `git mv`.
- Nic nie wypychaj na GitHub: repo jest tylko do podglądu, kod podawaj w czacie.
- Przed pisaniem kodu przeczytaj `AGENTS.md`, ten plik i `docs/tasks/season-3.md`.
- Sprawdzenie zmian: `pnpm typecheck && pnpm lint && pnpm build`.

Repo: https://github.com/ArexSpeed/aleague, branch `live-matches`.

## Cel

Mecze ligowe startują o ustawionej godzinie i jadą same, 1 bieg na minutę, z cronem z Supabase.
Wynik widać od razu, a między biegami można robić zmiany. To test przed pełną wersją z graczami.
Test obciążenia: cały sezon w jeden dzień, kolejki co 30 minut (do 24 meczów naraz).

## Zasady i decyzje

- v1: tylko liga klubowa. Heat 1 o godzinie startu, potem co minutę. Vercel + ta sama baza (`aleague`).
- Tryb `Auto` (jedzie cron) albo `Simulate` (ręcznie), dla meczu lub kolejki. Domyślnie `Simulate`.
- W `Auto` przyciski symulacji są zablokowane, a `Simulate round` pomija te mecze.
- `Auto` -> `Simulate` w trakcie meczu to pauza. Powrót: następny bieg za minutę.
- Godziny ustawia owner (`League start`, edycja kolejki i meczu). UI: Europe/Warsaw, baza: UTC.
- Zmiany do startu biegu, zapis od razu na serwer. Zmiana ownera ma pierwszeństwo przed trenerem.
- `Auto coach: On/Off` osobno dla każdej drużyny, domyślnie On.
- Po przerwie crona: dalej 1 bieg na minutę, bez nadrabiania.
- Nieznani uczestnicy (faza finałowa): mecz czeka.
- Wyniki zostają w jsonb, zmiany ownera w `speedway_match_orders`. Bez kolumny `version`
  (w `Auto` dane meczu zapisuje tylko cron).

## Stan (29.12.2026)

Na branchu:

- [x] 1. SQL `docs/sql/live-matches.sql` (`speedway_schedule`, `speedway_match_orders`),
      `types/schedule.ts`, `sim/live/store.ts`, `warsaw-time.ts`, `league-schedule.ts`
- [x] 2. `sim/live/actions.ts`, `schedule-dialogs.tsx`, przełącznik `Auto / Simulate`,
      godziny w Fixtures, blokada symulacji w `Auto`

Gotowy coach (`sim/match-coach.ts`): `playHeatByCoach(match)` robi zmiany i jedzie jeden bieg.

## Do zrobienia

### A. Dopasowanie do sezonów z bazy (przed cronem)

Sezon jest teraz ładowany z `speedway_seasons`, a kod live powstał przed tą zmianą.
Scalenie z `main` przechodzi bez konfliktów, typecheck, lint i build też, ale:

- [x] A.1 `sim/live/store.ts` ma `const SEASON = CURRENT_SEASON_ID`. Wartość zamarza przy imporcie,
      więc terminarz trafia do `season-2`. Użyć `CURRENT_SEASON_ID` bezpośrednio w zapytaniach.
- [x] A.2 Akcje w `sim/live/actions.ts` nie sprawdzają, czy sezon jest `closed`
      (`ownerOff()` tego nie robi). Dodać blokadę jak w `results-store.ts` (`assertSeasonWritable`).
- [x] A.3 `fixtures-tab.tsx`: `canSchedule` używa `isOwner()`, powinno `canEditSeason()`.
- [ ] A.4 Sprawdzić w aplikacji: `League start` w sezonie 3 zapisuje wiersze z `season_id = 'season-3'`.
      Błędne wiersze `season-2` powstałe po starcie sezonu 3 można usunąć.

### B. Endpoint ticka

- [x] B.1 `sim/open-match.ts`: przenieść `openMatch` z `sim/actions.ts`, żeby użył go też cron.
- [x] B.2 `sim/live/store.ts`: `readDue(now, limit)`, `claimHeat(due, next)` (update tylko, gdy
      `next_heat_at` się nie zmieniło i tryb to `auto`; porównanie z surową wartością z bazy),
      `saveFinished(fixtureId)`.
- [x] B.3 `sim/live/tick.ts`: `runTick()`. Do 100 meczów, po 8 równolegle, błąd jednego nie zatrzymuje
      reszty. Następny bieg = planowany + 60 s, a przy opóźnieniu teraz + 60 s.
      Raport: due, ridden, finished, waiting, errors, ms.
- [x] B.4 W `runTick` najpierw `await ensureSeason()`, potem wyjście, gdy sezon jest `closed`.
      Bez tego cron działałby na sezonie z repo (`season-2`).
- [x] B.5 `app/api/cron/tick/route.ts`: `POST` z `Authorization: Bearer <CRON_SECRET>`
      (porównanie `timingSafeEqual`; 401 zły sekret, 503 brak sekretu).
- [x] B.6 `proxy.ts`: wykluczyć `api/cron` z matchera. `CRON_SECRET` w `.env.local` i na Vercelu.
- [ ] B.7 Test `curl` na mecz z godziną za 1-2 minuty. Dwa wywołania naraz nie jadą dwóch biegów.

### C. Supabase Cron

SQL: `docs/sql/live-cron.sql` (do uruchomienia po deployu). Lokalnie zamiast crona:
`node --env-file=.env.local scripts/tick-loop.mjs`.

- [ ] C.1 `pg_cron` + `pg_net`, co ok. 10 s `POST /api/cron/tick`; sekret i URL w Vault.
- [ ] C.2 SQL woła endpoint tylko, gdy jakiś mecz `auto` ma `next_heat_at <= now()`.
- [ ] C.3 Nazwa zadania z prefiksem `aleague-` (projekt Supabase jest współdzielony).
- [ ] C.4 Log ticków i czyszczenie. `pg_net` tylko kolejkuje żądanie, więc cron pokaże sukces
      także przy błędzie HTTP: sprawdzać odpowiedzi `pg_net`.

### D. Zmiany w trakcie meczu i Auto coach

- [x] D.1 Skład przed Heat 1 i rezerwy/taktyczne w trakcie meczu zapisywane jako `orders`
      (`readOrders` / `saveOrders` są gotowe).
- [x] D.2 Tick stosuje zamówienia przed biegiem i oznacza je `applied` / `rejected` z powodem.
- [x] D.3 Przełącznik `Auto coach: On/Off` na drużynę (`coach_home`, `coach_away`);
      `planCoachMoves` przyjmuje listę stron.

### E. Live

- [x] E.1 Lekki endpoint tylko z danymi meczu, polling ok. 5 s, także dla gości.
- [x] E.2 Strona meczu: wynik i biegi odświeżają się same, `Next heat in 0:42`.
- [x] E.3 Fixtures: `LIVE` i aktualny wynik.

### F. Test obciążenia

- [ ] F.1 Cały sezon w jeden dzień, kolejki co 30 minut.
- [ ] F.2 Zmierzyć transfer Supabase (limit 5 GB), czas ticka i limit czasu funkcji na Vercelu.
- [ ] F.3 Liczba zapytań na mecz w ticku: `ensureSeason`, `ensureRiders` i status sezonu są
      cache'owane przez React `cache()`, co w route handlerze może nie działać.

### Na pełną wersję z graczami

- Seed meczu to `season:fixtureId` w publicznym repo, więc wyniki da się przewidzieć.
  Potrzebny tajny, losowy seed.
