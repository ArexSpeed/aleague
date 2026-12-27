# Live matches (automatyczne mecze)

## Zakres v1

- Tylko liga klubowa. Heat 1 o godzinie startu, potem 1 bieg na minutę.
- Vercel + ta sama baza Supabase (schemat `aleague`), cron z Supabase.

## Zasady

- Mecz lub kolejka ma tryb `Auto` (jedzie cron) albo `Simulate` (ręcznie). Domyślnie `Simulate`.
- Godzinę ustawia owner: przy meczu albo dla kolejki (ta sama godzina lub co X minut).
  Godzina musi być w przyszłości. Czas w UI: Europe/Warsaw, w bazie: UTC.
- W trybie `Auto` przyciski symulacji są zablokowane, a `Simulate round` pomija te mecze.
- Przełączenie na `Simulate` w trakcie meczu to pauza. Powrót na `Auto`: następny bieg za minutę.
- Zmiany można robić do startu biegu, zapisują się od razu na serwer.
- `Auto coach: On/Off` osobno dla każdej drużyny (domyślnie On). Zmiana ownera ma pierwszeństwo.
- Po przerwie crona mecz jedzie dalej po 1 biegu na minutę, bez nadrabiania.
- Nieznani uczestnicy (faza finałowa): mecz czeka.

## Technika

- Tabela `speedway_schedule`: season_id, fixture_id, mode, starts_at, next_heat_at,
  finished_at, coach_home, coach_away.
- `speedway_sim_matches.version`: zapis tylko, gdy wersja się nie zmieniła.
- `POST /api/cron/tick` z sekretem `CRON_SECRET`. Mecz jest "rezerwowany" przez
  przesunięcie `next_heat_at`, więc podwójne wywołanie nie pojedzie dwóch biegów.
- Supabase Cron co 10 s, `pg_net` woła endpoint tylko, gdy jakiś mecz czeka na bieg.
- Live: lekki endpoint z wynikiem, polling ok. 5 s, także dla gości.

## Etapy

1. SQL: nowa tabela i `version`; wersjonowany zapis meczu.
2. UI: godzina i przełącznik `Auto / Simulate` (mecz i kolejka).
3. Wydzielenie biegu z server actions i endpoint tick (test ręczny przez `curl`).
4. Supabase Cron i log ticków.
5. Zmiany w trakcie meczu i `Auto coach`.
6. Live na stronie meczu i w Fixtures (`LIVE`, `Next heat in 0:42`).
