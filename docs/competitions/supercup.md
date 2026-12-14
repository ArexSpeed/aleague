# SuperCup: superpuchar klubowy

Opis zasad rozgrywek i status implementacji. Konwencje wspólne (identyfikatory, format jako dane per sezon) jak w `docs/competitions/nations.md`. SuperCup jest drugą opcją filtra `kind=cup` (`competition=supercup`).

## Zasady wspólne

- Identyfikator rozgrywek (tag): `cup-supercup`. Osobne trofeum od Cup (`cup-cup`).
- Rozgrywany na koniec sezonu, po zakończeniu lig, Cup, Regio, Pairs i 4Teams.
- Mecze to zwykłe mecze klubowe (15 biegów), więc używają istniejącej tabeli biegowej, widoku meczu i symulacji.
- Format w danych per sezon: lista miejsc, kolejność rezerwy i format rozgrywek są definicją sezonu, a nie stałymi w kodzie.

## Uczestnicy: 16 klubów

Tylko mistrzowie z danego sezonu:

| Miejsca | Źródło                                                                     |
| ------- | -------------------------------------------------------------------------- |
| 4       | Mistrzowie lig: East Gold, West Gold, East Silver, West Silver             |
| 1       | Obrońca SuperCup (zwycięzca poprzedniego sezonu, w pierwszym sezonie brak) |
| 1       | Zwycięzca Cup                                                              |
| 8       | Zwycięzcy 8 turniejów Regio (po jednym na region)                          |
| 1       | Zwycięzca turnieju Pairs (`tournaments-pairs`)                             |
| 1       | Zwycięzca turnieju 4Teams (`tournaments-fours`)                            |

## Dublowanie klubów

- Klub zajmuje jedno miejsce, nawet jeśli zakwalifikował się z kilku źródeł (w widoku pokazujemy wszystkie powody, np. "East Gold champion, Cup winner").
- Wolne miejsca (16 minus liczba różnych klubów, w tym puste źródła, np. brak obrońcy) uzupełniane są po kolei z listy rezerwowej, z pominięciem klubów już zakwalifikowanych:
  1. wicemistrz East Gold, 2. wicemistrz West Gold (srebrni Gold),
  2. 3. miejsce East Gold, 4. 3. miejsce West Gold (brązowi Gold),
  3. finalista Cup (2. miejsce), 6. i 7. przegrani półfinaliści Cup (3. i 4. miejsce),
  4. ranking klubów, od najwyższej pozycji.
- Uzupełnianie zaczyna się dopiero, gdy wszystkie źródła podstawowe są rozstrzygnięte (inaczej nie wiadomo, ile jest wolnych miejsc). Puste źródło (brak obrońcy w pierwszym sezonie) jest rozstrzygnięte jako puste.
- Algorytm jest deterministyczny, bez losowania.

## Ranking klubów

- Ranking zespołów budowany na wzór Elo lub rankingu FIFA: na podstawie wyników oraz wygranych turniejów. To osobne zadanie.
- Do czasu jego powstania kolejność rezerwy z punktu 8: pozycja w lidze (Gold przed Silver, w obrębie ligi wyżej w końcowej tabeli).

## Format rozgrywek

Przyjęto (do potwierdzenia), wszystko jako dane w `sports/speedway/data/season-1/supercup.json`:

- Puchar od 1/8: `r1` 1/8, `r2` 1/4, `r3` 1/2, `r4` Final. Bez meczu o 3. miejsce.
- Jeden mecz (`legs: 1`); `legs: 2` włącza dwumecz (suma punktów).
- Rozstawienie 1-16, 8-9, ... według tymczasowego rankingu (pozycja w lidze). Wyższy rozstawiony jest gospodarzem (w dwumeczu gospodarzem rewanżu) i awansuje przy remisie, do czasu biegu dodatkowego.
- `testField`: 16 id klubów zastępuje kwalifikację (tylko do testów, w sezonie puste).

## Id meczów

`cup-supercup-<round>-<pair>-<leg>`, np. `cup-supercup-r1-1-1`.

## Widok w UI

- `kind=cup&competition=supercup`, taby Field, Fixtures (drabinka i Simulate), Stats, History (pusty).
- Mecz: zwykły widok meczu klubowego (Info, Squads, Heats; Stats jak w lidze jeszcze "coming soon").
- Tab Field: lista 16 miejsc (klub lub "TBD" z nazwą źródła), powody kwalifikacji, oznaczenie miejsc uzupełnionych z rezerwy oraz komunikat, na jakie źródła jeszcze czekamy.

## Do ustalenia

- Potwierdzenie formatu z sekcji "Format rozgrywek".
- Ranking klubów (model, aktualizacja).
- Obrońca trofeum od drugiego sezonu (`defender` w `supercup.json`).

## Status implementacji

| Element                                 | Stan                        |
| --------------------------------------- | --------------------------- |
| Lista uczestników (logika kwalifikacji) | zrobione                    |
| Terminarz i mecze                       | zrobione (format przyjęty)  |
| Ranking klubów                          | osobne zadanie (tymczasowy) |

## Szablon opisu rozgrywek (do kolejnych)

Uczestnicy, Format, Kolejki lub rundy, Punktacja i tie-break, Awanse, Statystyki (tag), Tabela biegowa, Widok w UI, Id meczów, Status.
