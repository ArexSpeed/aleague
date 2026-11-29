# Format meczu `individual-16`

Turniej indywidualny: 16 zawodników, 20 biegów rundy Regular po 4 zawodników, potem Semi-final (bieg 21) i Final (bieg 22). Format jest przypisany do rozgrywek w definicji (`matchFormat`), a tabela biegowa jest danymi, nie stałymi w silniku.

Używany przez: Individual Country (`individual-country`). Helmet i GP: do potwierdzenia.

## Uczestnicy i numeracja

- 16 zawodników z numerami startowymi 1-16. Przydział numerów: losowanie deterministyczne z ziarnem w definicji (propozycja, do ustalenia). Rezerwowych w pierwszej wersji brak.
- Reguły juniorskie pochodzą z definicji rozgrywek: Junior tylko zawodnicy do 21 lat, Open bez ograniczeń.
- Kolor kasku wynika z toru, jak w lidze: tor A red, B blue, C white, D yellow. Tor A jest wewnętrzny, tor D zewnętrzny.

## Tabela biegowa (biegi 1-20)

Klasyczna tabela 20 biegów (numery startowe 1-16 na torach A-D) jest danymi w `sports/speedway/sim/individual/format.ts`. Niezmienniki sprawdza `scripts/check-individual-16.ts`.

| Bieg | Tor A (czerwony) | Tor B (niebieski) | Tor C (biały) | Tor D (żółty) |
| ---- | ---------------- | ----------------- | ------------- | ------------- |
| 1    | 1                | 2                 | 3             | 4             |
| 2    | 5                | 6                 | 7             | 8             |
| 3    | 9                | 10                | 11            | 12            |
| 4    | 13               | 14                | 15            | 16            |
| 5    | 2                | 5                 | 9             | 13            |
| 6    | 6                | 1                 | 10            | 14            |
| 7    | 15               | 7                 | 3             | 11            |
| 8    | 4                | 8                 | 12            | 16            |
| 9    | 16               | 11                | 2             | 6             |
| 10   | 12               | 15                | 1             | 5             |
| 11   | 14               | 9                 | 8             | 3             |
| 12   | 10               | 13                | 4             | 7             |
| 13   | 7                | 12                | 14            | 2             |
| 14   | 8                | 1                 | 11            | 13            |
| 15   | 3                | 16                | 5             | 10            |
| 16   | 15               | 4                 | 6             | 9             |
| 17   | 2                | 8                 | 10            | 15            |
| 18   | 9                | 7                 | 16            | 1             |
| 19   | 12               | 3                 | 13            | 6             |
| 20   | 11               | 5                 | 14            | 4             |

Niezmienniki do sprawdzenia:

- każdy bieg ma 4 różnych zawodników, razem 80 startów, każdy zawodnik jedzie dokładnie 5 razy,
- numery 1-16 występują w tabeli, żaden numer spoza zakresu,
- każda para zawodników spotyka się dokładnie raz: 20 biegów × 6 par = 120 = liczba par z 16 zawodników. Tak jest w klasycznej tabeli, więc skrypt zgłasza każdy wyjątek,
- rozkład torów każdego zawodnika (5 startów na 4 tory) jest tylko raportowany, nie wymuszany.

## Semi-final i Final (biegi 21-22)

- Ranking po rundzie Regular: punkty zdobyte w biegach 1-20. Remisy: kolejno liczba 1., 2., 3. i 4. miejsc w biegach, potem statusy nieukończenia biegu (mniej jest lepiej), a przy dalszej równości zawodnik z niższym numerem startowym jest wyżej (ten sam klucz co w `four-team`, do potwierdzenia).
- Przed rozegraniem biegów 21-22 obsada jest projekcją z biegów rozegranych do tej pory (jak biegi nominowane w lidze).
- Bieg 21 (Semi-final): zawodnicy z miejsc 3-6 rankingu. Tory według miejsca w rankingu po kolei: 3 na A, 4 na B, 5 na C, 6 na D (ustalone).
- Bieg 22 (Final): miejsca 1-2 rankingu oraz dwóch najlepszych z Semi-final. Tory po kolei: 1. miejsce na A, 2. miejsce na B, zwycięzca Semi-final na C, drugi z Semi-final na D (ustalone).

## Punktacja

- Za miejsce w biegu 3-2-1-0.
- Punkty turnieju: bieg 1-20 plus bieg 22. Punkty z biegu 21 nie wchodzą do punktów turnieju, ale mogą wchodzić do statystyk zawodnika (do ustalenia).
- Punkty turnieju trafiają do tabeli cyklu `individual-country` (suma z trzech turniejów).
- Klasyfikacja miejsc w turnieju: 1-4 według kolejności w Final, 5-6 dwaj odpadnięci z Semi-final według rankingu rundy zasadniczej (Semi-final nie daje punktów, tylko eliminuje), 7-16 według rundy zasadniczej. Wynik i punkty (`result.standings`) są zapisywane w rekordzie turnieju, tabela cyklu czyta je bez przeliczania biegów.

## Zmiany zawodników

- W pierwszej wersji brak rezerwowych i zmian. Zawodnik niezdolny do jazdy: do ustalenia.

## Do ustalenia

- Przydział numerów startowych i wybór torów w biegach 21-22.
- Remisy na granicach miejsc (2/3, 6/7) oraz w Final: kryterium albo bieg dodatkowy.
- Czy punkty z Semi-final liczą się do statystyk zawodnika.
- Klasyfikacja miejsc w turnieju (propozycja: 1-4 z Final, 5-6 z Semi-final, 7-16 według rundy Regular).
- Rezerwowi i zmiany zawodników.

## Status implementacji

| Element                                        | Stan                                                    |
| ---------------------------------------------- | ------------------------------------------------------- |
| Format jako dane (`format.ts`)                 | gotowe, poza rejestrem `MatchFormat`                    |
| Tabela biegowa 1-20 i niezmienniki             | gotowe (`check-individual-16.ts`)                       |
| Model i zapis turnieju (`StoredTournament`)    | gotowe                                                  |
| Symulacja biegów 1-22, ręczny wynik, cofnięcie | gotowe (`play.ts`, akcje w `sim/individual/actions.ts`) |
| Ranking po 20 biegach, awans, obsada 21-22     | gotowe (projekcja przed rozegraniem)                    |
| Punkty turnieju i klasyfikacja miejsc          | gotowe                                                  |
| Strona turnieju z biegami i aside              | do zrobienia (Etap 4)                                   |
