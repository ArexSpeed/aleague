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

- Rezerwa zwykła: za dowolnego zawodnika ze slotów 1-7 może wejść junior ze slotów 6, 7, 8 (nie ten, który już jedzie w tym biegu). Zastąpiony nie jedzie w tym biegu. Slot 8 (czysty rezerwowy) może pojechać maksymalnie w 5 biegach.
- Rezerwa taktyczna: tylko gdy drużyna przegrywa co najmniej 6 punktami po poprzednim biegu i tylko na najbliższy bieg. Za innego zawodnika może wejść zawodnik ze slotów 1-7 (juniorzy 6-7 też). Każdy zawodnik może być taktyczny tylko raz w meczu.
- Limity biegów: zawodnik jedzie maksymalnie 5 biegów, a jeśli był taktyczny, maksymalnie 6.
- Mnożnik punktów zawodnika taktycznego: `tacticalPointsMultiplier` = 1 (bez podwajania).
- Zmiany robi użytkownik albo (w kolejnym kroku, `coach-ai`) trener symulatora; zmiana użytkownika ma pierwszeństwo.

## Do ustalenia

- Próg taktyki: "co najmniej 6" (jak w dokumentacji Nation League) czy "więcej niż 6".
- Czy zawodnikiem taktycznym mogą być juniorzy (teraz tak).
- Mnożnik punktów taktycznych (teraz 1) oraz limity 5/6/5 (skopiowane z Nation League).
- Maksymalnie jedna zmiana drużyny w biegu (do dodania razem z trenerem).

## Status implementacji

| Element                                         | Stan                |
| ----------------------------------------------- | ------------------- |
| Format jako dane, tabela biegowa                | zrobione            |
| Biegi nominowane                                | zrobione            |
| Zasady zmian jako dane i walidacja              | zrobione (ten krok) |
| Automatyczny trener (zmiany zwykłe i taktyczne) | `coach-ai.md`       |
