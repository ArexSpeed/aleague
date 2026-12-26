# Trener AI w meczach wielodrużynowych (Fours, Pairs, Regio)

Kod: `sports/speedway/engine/v1/event/coach.ts`, zapis zmian: `sports/speedway/sim/team-event/coach.ts`.

- Trener nie ma własnych zasad zmian. Wybiera tylko spośród zmian, na które pozwala
  `validateEventSubstitution` dla danego formatu.
- Zmiana zwykła: rezerwowy za zawodnika podstawowego (wszystkie formaty).
- Zmiana taktyczna: tylko tam, gdzie format ją ma (czwórmecz: strata min. 6 pkt do lidera, od biegu 5,
  zawodnik raz w meczu).
- Rotacja: po 1/3 biegów rezerwowy, który jeszcze nie jechał, zastępuje słabo punktującego zawodnika.
- Trener nie zna formy dnia; ocenia ją po wynikach z rozegranych biegów.
- Zmiany zaplanowane przez użytkownika mają pierwszeństwo. „Set heat” nie uruchamia trenera.
- Undo usuwa zmiany trenera z cofniętego biegu (`auto: true`).
- Zawody indywidualne nie mają zmian.

Sprawdzenie: `pnpm dlx tsx scripts/check-event-coach.ts`.
