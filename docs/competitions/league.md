# League: ligi klubowe

Opis zasad rozgrywek i status implementacji. Konwencje wspólne (identyfikatory, format jako dane per sezon) jak w `docs/competitions/nations.md`.

## Zasady wspólne

- Dwie niezależne ścieżki geograficzne: East i West, w każdej dwa poziomy: Gold (1) i Silver (2).
- Identyfikatory rozgrywek (tag): `east-gold`, `west-gold`, `east-silver`, `west-silver`.
- Filtry w UI: `kind=league`, druga linia `group=gold-west|gold-east|silver-west|silver-east`.
- Format w danych per sezon: etapy, grupy, przenoszenie punktów, awanse i spadki są w `sports/speedway/data/season-1/competitions.json`, a nie na stałe w kodzie.
- Mecz: `classic-15` (15 biegów, w tym 2 nominowane, 8 zawodników), patrz `docs/match-format/classic-16.md`. Bez zmian.
- Daty: z tygodnia kalendarza (co 4. tydzień jest wolny od ligi).

## Rozgrywki

| Liga        | Drużyny | Faza zasadnicza                 | Faza finałowa     | Kolejki | Mecze |
| ----------- | ------- | ------------------------------- | ----------------- | ------- | ----- |
| East Gold   | 16      | każdy z każdym x2 (30 kolejek)  | brak              | 30      | 240   |
| West Gold   | 12      | każdy z każdym x2 (22)          | 2 grupy po 6 (10) | 32      | 192   |
| East Silver | 8       | każdy z każdym x2 (14)          | 2 grupy po 4 (6)  | 20      | 80    |
| West Silver | 12      | grupy A i B po 6, każda x2 (10) | 2 grupy po 6 (10) | 20      | 120   |

## Faza finałowa

| Liga        | Grupa (id)                 | Skład         | Miejsca końcowe |
| ----------- | -------------------------- | ------------- | --------------- |
| West Gold   | Championship (`champions`) | miejsca 1-6   | 1-6             |
| West Gold   | Relegation (`relegation`)  | miejsca 7-12  | 7-12            |
| East Silver | Promotion (`promotion`)    | miejsca 1-4   | 1-4             |
| East Silver | Relegation (`relegation`)  | miejsca 5-8   | 5-8             |
| West Silver | Promotion (`promotion`)    | A 1-3 i B 1-3 | 1-6             |
| West Silver | Relegation (`relegation`)  | A 4-6 i B 4-6 | 7-12            |

- W grupie finałowej każdy z każdym dwa razy (mecz i rewanż).
- Faza finałowa startuje automatycznie, gdy wszystkie mecze fazy zasadniczej danej ligi są zakończone (w West Silver: obie grupy). Bez przycisku.
- Grupa wyznacza zakres miejsc: klub z grupy dolnej nie wyprzedzi klubu z górnej, nawet z większą liczbą punktów.
- Po rozpoczęciu pierwszego meczu finałowego wyników fazy zasadniczej tej ligi nie można cofać ani resetować (skład grup musi zostać).

## Punktacja i tie-break

- Mecz: wygrana 2, remis 1, porażka 0.
- Bonus: 1 punkt za lepszy wynik w dwumeczu. Liczony osobno w każdym etapie.
- Kolejność: punkty, różnica małych punktów, małe punkty zdobyte, a na końcu id klubu (żeby wynik był zawsze ten sam).
- Przenoszenie punktów do fazy finałowej (parametr `carry` per liga): `all` (cała faza zasadnicza), `head-to-head` (tylko mecze między klubami tej samej grupy finałowej), `none` (od zera).
  - West Gold: `all`.
  - East Silver: `all`.
  - West Silver: `all` (tymczasowo, patrz Do ustalenia).
- Przenoszone są razem: punkty, bonusy, małe punkty i bilans meczów.

## Awanse i spadki

Dane w `movement`. `ranks` to miejsca końcowe w całej lidze (nie w grupie). Liczbę drużyn zmienia się w danych.

| Z           | Miejsca | Do          |
| ----------- | ------- | ----------- |
| East Gold   | 15-16   | East Silver |
| East Silver | 1-2     | East Gold   |
| West Gold   | 11-12   | West Silver |
| West Silver | 1-2     | West Gold   |

Przeniesienie klubów na nowy sezon i ewentualne baraże to osobne zadania.

## Statystyki

Jeden tag na ligę: faza zasadnicza i finałowa liczą się razem. Puchar i inne rozgrywki osobno. Rozstawienie pucharu dalej bierze tylko fazę zasadniczą.

## Widok w UI

- Taby: Table, Fixtures, Stats, History.
- Table: East Gold jedna tabela. West Silver w fazie zasadniczej: Group A i Group B. Po starcie fazy finałowej: dwie tabele grup finałowych z miejscami ciągłymi (np. 1-6 i 7-12).
- Strefy awansu i spadku wynikają z `movement`.
- Fixtures: kolejki ciągłe przez oba etapy (West Gold 1-22, potem 23-32).
- History: wybór sezonu (`season`, tylko zakończone sezony z `data/history/seasons.ts`), pod spodem tabela jak w Table i lista kolejek jak w Fixtures, bez linków do drużyn i meczów. Dane z pliku `data/history/season-N-league.json`, budowanego skryptem `scripts/build-league-history.ts` z `backups/season-N/`. Tylko `kind=league`; Nations bez History.

## Id meczów

`<league>-<stage>-<matchday>-<match>`, gdzie `<stage>` to `regular` lub `final`, a `<matchday>` ma dwie cyfry. Przykłady: `west-gold-regular-01-1`, `west-gold-final-23-1`.

## Do ustalenia

- West Silver: czy przed fazą finałową punkty są przenoszone w całości, tylko z meczów bezpośrednich, czy kluby startują od zera.
- Czy przy równej liczbie punktów ma decydować dwumecz bezpośredni przed bilansem.
- Baraże zamiast bezpośrednich awansów i spadków.

## Status implementacji

| Element                           | Status         |
| --------------------------------- | -------------- |
| Faza zasadnicza: terminarz, mecze | zrobione       |
| Grupy A i B w tabeli West Silver  | do zrobienia   |
| Faza finałowa                     | do zrobienia   |
| Strefy awansu i spadku            | do zrobienia   |
| Zmiana lig po sezonie             | osobne zadanie |
