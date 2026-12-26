# Format meczu `classic-15`

Format meczu ligi klubowej i pucharu. Przypisany do rozgrywek w definicji (`matchFormat`), tabela biegowa i zasady zmian są danymi w `sports/speedway/engine/v1/formats.ts`.

## Składy

- 8 zawodników na drużynę (sloty 1-8). Numeracja: goście 1-8, gospodarze 9-16 (numer = slot, u gospodarzy slot + 8).
- Sloty 6-8 to juniorzy (wiek do 21 lat).
- W biegach zasadniczych jadą sloty 1-7, slot 8 nie jedzie nigdy (czysty rezerwowy).
- Zmiany składu przed pierwszym biegiem: dowolne.

## Tabela biegowa

W każdym biegu jadą 2 zawodników gospodarzy i 2 gości. Sloty 1-5 jadą po 4 biegi, sloty 6 i 7 po 3, slot 8 żadnego.

| Bieg | Gospodarze (numer) | Goście (numer) |
| ---- | ------------------ | -------------- |
| 1    | 9, 10              | 1, 2           |
| 2    | 14, 15             | 6, 7           |
| 3    | 11, 12             | 3, 4           |
| 4    | 13, 15             | 5, 7           |
| 5    | 11, 12             | 1, 2           |
| 6    | 13, 14             | 3, 4           |
| 7    | 9, 10              | 5, 6           |
| 8    | 13, 15             | 1, 2           |
| 9    | 9, 10              | 3, 4           |
| 10   | 11, 12             | 5, 7           |
| 11   | 9, 13              | 2, 4           |
| 12   | 11, 14             | 1, 6           |
| 13   | 10, 12             | 3, 5           |
| 14   | nominowani         | nominowani     |
| 15   | nominowani         | nominowani     |

## Biegi nominowane (14-15)

- Ranking drużyny po biegu 13: wszystkie 8 slotów, według punktów meczowych, remis rozstrzyga ocena ogólna zawodnika.
- Bieg 14: z zawodników na miejscach 3-5 rankingu jadą dwaj o najwyższej ocenie ogólnej.
- Bieg 15: zawodnicy na miejscach 1-2.
- Ranking do biegu 15 nie uwzględnia biegu 14.

## Zmiany zawodników

- Zawodnik zastąpiony nie jedzie w tym biegu. Zmiennik nie może już jechać w tym samym biegu.

| Kogo zastępujemy   | Rezerwa zwykła           | Rezerwa taktyczna          |
| ------------------ | ------------------------ | -------------------------- |
| Senior (sloty 1-5) | junior ze slotów 6, 7, 8 | dowolny ze slotów 1-8      |
| Junior (sloty 6-8) | tylko slot 8 (nr 8 / 16) | tylko junior ze slotów 6-8 |

- Junior nigdy nie może być zastąpiony przez seniora.
- Rezerwa taktyczna: tylko gdy drużyna przegrywa co najmniej 6 punktami po poprzednim biegu i tylko na najbliższy bieg. Każdy zawodnik może być taktyczny tylko raz w meczu.
- Limity biegów: zawodnik (także nr 8 / 16) jedzie maksymalnie 5 biegów, licząc nominowane. Szósty bieg jest możliwy tylko, gdy jeden z nich to rezerwa taktyczna.
- Zawodnik, który ma już 5 biegów bez taktycznej, nie jest brany do biegów nominowanych.
- Mnożnik punktów zawodnika taktycznego: `tacticalPointsMultiplier` = 1 (bez podwajania).
- Zmiany robi użytkownik albo trener symulatora (`sim/match-coach.ts`); zmiana użytkownika ma pierwszeństwo.

## Punktacja

- Za miejsce w biegu 3-2-1-0. Wynik meczu to suma punktów biegowych obu drużyn.

## Do ustalenia

- Mnożnik punktów taktycznych (teraz 1).
- Klub bez 3 juniorów: kto jedzie z numerem 8 / 16.
