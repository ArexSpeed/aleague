# Format meczu `pairs-8`

Turniej parowy dla 8 drużyn: 28 biegów, każda para jedzie z każdą inną dokładnie raz, oraz 2 biegi dodatkowe (o 3. i o 1. miejsce), razem 30. Tabela biegowa i punktacja miejsc są danymi.

Używany przez: Nation Pairs (`nation-pairs`) i Nation Junior Pairs (`nation-junior-pairs`). Pairs klubowe mają osobny format `pairs-6`.

## Składy i numeracja

| Para | Zawodnik 1 | Zawodnik 2 | Rezerwowy |
| ---- | ---------- | ---------- | --------- |
| 1    | 1          | 2          | 17        |
| 2    | 3          | 4          | 18        |
| 3    | 5          | 6          | 19        |
| 4    | 7          | 8          | 20        |
| 5    | 9          | 10         | 21        |
| 6    | 11         | 12         | 22        |
| 7    | 13         | 14         | 23        |
| 8    | 15         | 16         | 24        |

- Numer podstawowego = 2 × indeks pary + slot (indeks od 0, slot 1-2), rezerwowy = 17 + indeks.
- Numery par 1-8 są losowane deterministycznie (ziarno z id meczu).
- Skład: 3 zawodników ze składu reprezentacji (10). W Junior tylko juniorzy (wiek <= 21).
- Zmiany składu przed pierwszym biegiem: dowolne.

## Punktacja biegu

- Miejsca 1-4: 4, 3, 2, 0 punktów (parametr formatu).
- Defekt, upadek, wykluczenie, taśma (d, u, w, t): 0 punktów. Silnik v1 jeszcze ich nie generuje.
- W biegu rozdawanych jest 9 punktów: 252 w biegach 1-28 i 270 w całym turnieju.
- Brak punktów bonusowych.

## Tabela biegowa

Kaski i tory: A czerwony, B biały, C niebieski, D żółty. Pierwsza para z kolumny "Pary" ma tory A i C, druga B i D.

| Bieg | Pary  | A   | B   | C   | D   |
| ---- | ----- | --- | --- | --- | --- |
| 1    | 1 - 2 | 1   | 3   | 2   | 4   |
| 2    | 3 - 4 | 5   | 7   | 6   | 8   |
| 3    | 5 - 6 | 9   | 11  | 10  | 12  |
| 4    | 7 - 8 | 13  | 15  | 14  | 16  |
| 5    | 4 - 1 | 7   | 1   | 8   | 2   |
| 6    | 2 - 3 | 3   | 5   | 4   | 6   |
| 7    | 8 - 5 | 15  | 9   | 16  | 10  |
| 8    | 6 - 7 | 11  | 13  | 12  | 14  |
| 9    | 1 - 3 | 1   | 5   | 2   | 6   |
| 10   | 4 - 2 | 7   | 3   | 8   | 4   |
| 11   | 5 - 7 | 9   | 13  | 10  | 14  |
| 12   | 8 - 6 | 15  | 11  | 16  | 12  |
| 13   | 5 - 1 | 9   | 1   | 10  | 2   |
| 14   | 2 - 6 | 3   | 11  | 4   | 12  |
| 15   | 7 - 3 | 13  | 5   | 14  | 6   |
| 16   | 4 - 8 | 7   | 15  | 8   | 16  |
| 17   | 1 - 6 | 1   | 11  | 2   | 12  |
| 18   | 5 - 2 | 9   | 3   | 10  | 4   |
| 19   | 3 - 8 | 5   | 15  | 6   | 16  |
| 20   | 7 - 4 | 13  | 7   | 14  | 8   |
| 21   | 7 - 1 | 13  | 1   | 14  | 2   |
| 22   | 2 - 8 | 3   | 15  | 4   | 16  |
| 23   | 3 - 5 | 5   | 9   | 6   | 10  |
| 24   | 6 - 4 | 11  | 7   | 12  | 8   |
| 25   | 1 - 8 | 1   | 15  | 2   | 16  |
| 26   | 7 - 2 | 13  | 3   | 14  | 4   |
| 27   | 6 - 3 | 11  | 5   | 12  | 6   |
| 28   | 4 - 5 | 7   | 9   | 8   | 10  |

Niezmienniki: 28 różnych zestawów par, każdy zawodnik 1-16 jedzie 7 razy, rezerwowi nie występują w tabeli.

Zawodnicy jednej pary mogą zamienić się polami swojej drużyny (np. w biegu 1 nr 1 z toru C, nr 2 z toru A). Tory nie wpływają dziś na symulację, więc to osobne, późniejsze zadanie.

## Tabela po 28 biegach i remisy

Suma punktów pary. Remis, kolejno (przyjęto):

1. punkty w biegach bezpośrednich remisujących par (mini tabela),
2. liczba 1., potem 2. i 3. miejsc zawodników pary,
3. numer pary (niższy wyżej).

## Biegi dodatkowe (29-30)

- Bieg 29 (o 3. miejsce): pary z miejsc 3 i 4 tabeli.
- Bieg 30 (o 1. miejsce): pary z miejsc 1 i 2 tabeli.
- Tory: para wyżej w tabeli na A i C, niżej na B i D, w parze niższy numer na A lub B.
- Miejsca końcowe 1-2 z biegu 30, 3-4 z biegu 29, 5-8 z tabeli.
- Punkty z biegów dodatkowych liczą się zawodnikom (statystyki), nie zmieniają tabeli po 28 biegach.

## Zmiany zawodników

- Rezerwowy może zastąpić dowolnego zawodnika swojej pary w każdym nierozegranym biegu, maksymalnie w 5 biegach (łącznie z dodatkowymi).
- Brak zmiany taktycznej. Zawodnik podstawowy jedzie maksymalnie 8 biegów (7 i dodatkowy).

## Status implementacji

| Element                  | Stan         |
| ------------------------ | ------------ |
| Format jako dane         | do zrobienia |
| Symulacja i klasyfikacja | do zrobienia |
| Zmiany zawodników        | do zrobienia |
| Strona meczu             | do zrobienia |
