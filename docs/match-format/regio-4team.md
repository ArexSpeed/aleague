# Format meczu `regio-4team`

Czwórmecz klubowy w stylu Ekstraligi U24: 4 drużyny w jednym meczu, w każdej 4 zawodników podstawowych i 1 rezerwowy, 18 biegów. W każdym biegu jadą po dwóch zawodników z dwóch drużyn. Format jest przypisany do rozgrywek w definicji (`matchFormat`), a tabela biegowa jest danymi.

Używany przez: Regio (`tournaments-regio`), czyli mecze grupowe (6 rund) i finał.

## Składy i numeracja

- Drużyny I-IV. Zawodnicy podstawowi: I 1-4, II 5-8, III 9-12, IV 13-16 (numer = 4 × indeks drużyny + slot, indeks od 0). Rezerwowi: I 17, II 18, III 19, IV 20.
- Przydział drużyn: kolejność uczestników fixture [gospodarz, gość 1, gość 2, gość 3] to I, II, III, IV (gospodarz meczu to I). W finale gospodarz to 1. klub tabeli grupy.
- Reguły składu pochodzą z definicji rozgrywek: wśród czterech zawodników podstawowych co najmniej jeden junior, rezerwowy tylko junior.
- Zmiany składu przed pierwszym biegiem: dowolne, jak w lidze.
- Tory nie wpływają na symulację w obecnej wersji gry (są zapisywane i wyświetlane).

## Tabela biegowa

Tor A jest wewnętrzny, tor D zewnętrzny.

| Bieg | Tor A | Tor B | Tor C | Tor D | Drużyny |
| ---- | ----- | ----- | ----- | ----- | ------- |
| 1    | 5     | 1     | 6     | 2     | I-II    |
| 2    | 11    | 15    | 12    | 16    | III-IV  |
| 3    | 13    | 7     | 14    | 8     | II-IV   |
| 4    | 3     | 9     | 4     | 10    | I-III   |
| 5    | 9     | 5     | 10    | 6     | II-III  |
| 6    | 1     | 13    | 2     | 14    | I-IV    |
| 7    | 7     | 11    | 8     | 12    | II-III  |
| 8    | 15    | 3     | 16    | 4     | I-IV    |
| 9    | 14    | 10    | 13    | 9     | III-IV  |
| 10   | 12    | 2     | 11    | 1     | I-III   |
| 11   | 6     | 16    | 5     | 15    | II-IV   |
| 12   | 4     | 8     | 3     | 7     | I-II    |
| 13   | 4     | 16    | 1     | 13    | I-IV    |
| 14   | 12    | 2     | 9     | 3     | I-III   |
| 15   | 8     | 10    | 5     | 11    | II-III  |
| 16   | 14    | 6     | 15    | 7     | II-IV   |
| 17   | 16    | 12    | 13    | 9     | III-IV  |
| 18   | 6     | 4     | 7     | 1     | I-II    |

- W każdym biegu jadą po dwóch zawodników z dwóch drużyn (kolumna Drużyny).
- Każda para drużyn spotyka się w dokładnie 3 biegach (6 par × 3 = 18 biegów).
- Każda drużyna ma 18 startów. Zawodnicy 1, 4, 6, 7, 9, 12, 13, 16 jadą po 5 razy, a 2, 3, 5, 8, 10, 11, 14, 15 po 4 razy.
- Rezerwowi (17-20) nie mają biegów w tabeli, jadą tylko jako zmiana.

## Zmiany zawodników

- Rezerwowy może pojechać w miejsce dowolnego zawodnika podstawowego swojej drużyny w biegu, w którym ten ma wystartować. Maksymalnie 5 biegów (jak rezerwa zwykła w `four-team`).
- Brak biegów nominowanych i rezerwy taktycznej.

## Punktacja

- Za miejsce w biegu 3-2-1-0. Zawodnik, który nie ukończył biegu (upadek, defekt, wykluczenie), zdobywa 0 punktów.
- Punkty drużyny w meczu to suma punktów jej zawodników w 18 biegach (łącznie 108 punktów w meczu, 18 × 6). Klasyfikacja meczu: drużyny według sumy punktów, miejsca 1-4.
- Punkty meczowe do tabeli grupy: za miejsce w klasyfikacji meczu 3-2-1-0 (1. miejsce 3 punkty, 4. miejsce 0). Tabela grupy to suma punktów meczowych z 6 rund.

## Remisy

Remisy rozstrzygają biegi bezpośrednie: suma punktów remisujących drużyn (klubów) w biegach, w których jechały przeciwko sobie. Więcej punktów jest wyżej.

- **W klasyfikacji meczu:** dla pary to 3 biegi bezpośrednie. Dla trzech lub czterech remisujących liczą się biegi, w których jadą dwie z nich, a wynik to suma punktów każdej w tych biegach. Jeśli remis dotyczy dalej części drużyn, zasada powtarza się tylko dla nich.
- **W tabeli grupy:** biegi bezpośrednie remisujących klubów ze wszystkich meczów grupy (para klubów spotyka się w 2 lub 3 czwórmeczach, czyli w 6 lub 9 biegach bezpośrednich), zasada jak wyżej.
- **Dalsza równość (propozycja):**
  1. w meczu: więcej 1. miejsc zawodników drużyny w biegach, potem kolejność drużyn I-IV (I wyżej),
  2. w tabeli grupy: większa suma punktów biegowych w grupie, potem pozycja w rankingu klubów.
- **Finał:** ten sam format, gospodarz to 1. klub tabeli grupy. Zwycięzca finału to 1. miejsce klasyfikacji meczu, remisy jak w klasyfikacji meczu.

## Do ustalenia

- Zmiany zawodników: limit biegów rezerwowego i czy zmiana jest dozwolona w trakcie meczu (propozycja wyżej).
- Dalsza równość po biegach bezpośrednich (propozycja w sekcji Remisy).
- Obsada drużyn II-IV w finale (propozycja: II to 2. klub tabeli, III to 3., IV to 4.).

## Rozstrzygnięte

- Tabela biegowa 18 biegów, numeracja zawodników i rezerwowych I-IV.
- Punktacja 3-2-1-0 w biegu, w meczu (suma punktów) i do tabeli grupy (miejsce w meczu).
- Remisy rozstrzygają biegi bezpośrednie.

## Status implementacji

| Element                                      | Stan   |
| -------------------------------------------- | ------ |
| Format jako dane i walidacja tabeli biegowej | gotowe |
| Składy 4 plus rezerwowy i reguły juniorskie  | gotowe |
| Zmiany zawodników (rezerwowy, ręcznie)       | gotowe |
| Klasyfikacja meczu i remisy (biegi bezpośr.) | gotowe |
| Tabela grupy i finał Regio                   | gotowe |
| Strona meczu, symulacja rundy, statystyki    | gotowe |
| Automatyczne zmiany w symulacji              | trener AI (`engine/v1/event/coach.ts`) |
