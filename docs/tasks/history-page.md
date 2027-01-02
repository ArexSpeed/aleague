# Zadanie: osobna strona History

Cel: nowa podstrona `/<sport>/history` obok Competitions i Teams, z tabami `Results`, `Stats`, `Medals`, `Records`, `Versus`.
Tab `History` w Competitions jest usunięty, jego widoki są w `views/history/tabs/results/`.
Etykiety i widoki po angielsku. Bieżący sezon nie wchodzi do History (tylko sezony zamknięte).

## 1. Stan obecny (z kodu)

| Co                                    | Sezon 1                                   | Sezon 2 i dalej                      |
| ------------------------------------- | ----------------------------------------- | ------------------------------------ |
| Tabele i terminarz lig                | `season-1-league.json` (ok. 90 KB)        | `speedway_seasons.history -> league` |
| Puchary, turnieje, Nation, Individual | `season-1-competitions.json` (ok. 175 KB) | `history -> competitions`            |
| Zawodnicy: statystyki, mecze, medale  | `season-1-riders.json` (ok. 820 KB)       | `history -> riders`                  |
| Medale klubów                         | `season-1.json` (7 KB)                    | `history -> club`                    |
| Składy i umiejętności                 | `season-1/riders.json`                    | `history -> roster`                  |

### Problem z zapytaniami

- `getStoredHistory` pobiera **całą** kolumnę `history` (szacuję ponad 1 MB na sezon, wg plików sezonu 1) i całą parsuje Zodem, także gdy widok potrzebuje jednej tabeli.
- `cache()` z Reacta działa tylko w obrębie jednego requestu, a klient Supabase ma `no-store`. Każde wejście w History sezonu 2 pobiera wszystko od nowa.
- `getClubHistory` (aside klubu w Teams) pobiera tak **wszystkie** zamknięte sezony.
- `Medals`, `Records` i `Versus` czytają wszystkie sezony, więc bez zmian koszt rośnie z każdym sezonem.

Rzeczywisty rozmiar można sprawdzić w SQL Editor:

```sql
select season_id,
       pg_size_pretty(octet_length(history::text)::bigint) as json_size,
       pg_size_pretty(pg_column_size(history)::bigint)     as stored_size
from aleague.speedway_seasons
order by season_id;
```

## 2. Założenia techniczne

### URL

`/speedway/history?tab=results&kind=league&group=gold-west&season=1`

Nazwy parametrów jak w Competitions (`kind`, `group`, `competition`, `country`, `category`, `division`, `view`, `venue`, `season`).

| Tab     | Rodzaj i podfiltr | Season      | Uwagi                         |
| ------- | ----------------- | ----------- | ----------------------------- |
| Results | tak               | tak         | jak obecne History            |
| Stats   | tak               | tak         | jeden sezon i jedne rozgrywki |
| Medals  | tak               | nie         | wszystkie sezony              |
| Records | tak               | nie         | wszystkie sezony              |
| Versus  | własne selektory  | opcjonalnie | Teams albo Riders             |

### Pliki

```text
app/(app)/[sport]/history/page.tsx
sports/speedway/views/history/
  history-page.tsx  history-filters.tsx  search-params.ts
  tabs/results/  tabs/stats/  tabs/medals/  tabs/records/  tabs/versus/
sports/speedway/api/history/      zapytania dla tabów
sports/speedway/sim/history/      czyste funkcje: medale, rekordy, versus
```

Nic nie kopiujemy. Nowa strona importuje istniejące widoki History. Przeniesienia (`git mv`) zrobimy przy czyszczeniu.

### Dane i cache (bez zmiany schematu)

1. Czytać tylko potrzebną część JSON, np. `.select("league:history->league")`.
2. Cache między requestami: osobna funkcja na (sezon, część) z `use cache: remote`, `cacheLife("max")`, `cacheTag("history-season-N")`. Zamknięty sezon się nie zmienia.
3. `updateTag` przy End season, zmianie statusu sezonu i usunięciu sezonu.
4. Nie cache'ować błędu ani `null`: dziś błąd odczytu zwraca `null`, który zostałby w cache na długo. Funkcja z cache ma rzucać wyjątek, `catch` ma być na zewnątrz.
5. Dla tabów all-time: z każdego sezonu liczyć mały wycinek (np. same medale), cache'ować go, a sumować w pamięci.

Przed kodem: przeczytać w `node_modules/next/dist/docs/` strony o `use cache: remote`, `cacheTag`, `updateTag` i sprawdzić, jak zachowuje się tam fetch z `no-store`.

## 3. Kroki

Po każdym kroku: `pnpm typecheck && pnpm lint && pnpm build`.

### Kroki 1-3 (zrobione)

- [x] 1. Strona `/<sport>/history`, taby, URL; w nawigacji `History`, usunięte `Cofnij`.
- [x] 2. Odczyt `history` po częściach i cache `use cache: remote` (opis w `docs/history.md`).
- [x] 3. Tab Results na widokach ze starego taba History; Back w meczu prowadzi na nową stronę.

### Krok 4. Stats (zrobione)

Dane już są w `history -> riders` (mecze, biegi, punkty, bonusy, średnie, miejsca 1-4).

- [x] Wycinek (sezon, rozgrywki) po stronie serwera, do przeglądarki tylko wiersze tabeli.
- [x] Reużyć tabelę, sortowanie i dialog filtrów ze Stats w Competitions. Domyślnie AVH.
- [x] Individual i GP: miejsce, punkty, wygrane, podia. Country wybierane po narodowości zawodnika.

Ograniczenia: brak podziału Home/Away (nie zapisujemy go), brak GPE.

### Krok 5. Medals (zrobione)

- [x] Źródło: miejsca 1-3 z tabel lig i z `competitions[*].places` (kluby, nacje, zawodnicy). `season-1.json` nie wystarczy, bo nie ma Nation ani Individual.
- [x] Czysta funkcja `buildMedalTable` + skrypt `scripts/check-medal-table.ts`.
- [x] Tabela: Pos, Team/Rider, Gold, Silver, Bronze, Total. Sortowanie: złoto, srebro, brąz.
- [x] Regio: suma z 8 grup.

### Krok 6. Records (zrobione)

Każdy rekord to jedna czysta funkcja w rejestrze (`id`, `label`, dla jakich rozgrywek), więc kolejne dodaje się bez ruszania UI.

Pierwsza paczka:

- [x] Rozgrywki drużynowe: najwyższe zwycięstwo, najwięcej punktów drużyny w meczu.
- [x] Zawodnicy: najwięcej punktów w meczu i w sezonie, najlepsza średnia (z minimum biegów).
- [x] Individual i GP: najwięcej tytułów, wygranych rund, podiów i punktów (sezon i łącznie).

Nie da się teraz: rekordy torów i czasów (historia nie ma biegów), rekordy z datami (brak dat), GPE.

### Krok 7. Versus: drużyny (zrobione)

- [x] Wybór dwóch klubów albo nacji.
- [x] Mecze bezpośrednie: liga, Cup, SuperCup, Nation (bilans, małe punkty, lista z linkami do meczów).
- [x] Osobno turnieje, w których obie startowały (miejsca), bez wliczania do bilansu.

### Osobne zadanie po zakończeniu

- [x] Usunięcie taba History z Competitions, `git mv` widoków do `views/history/`, usunięcie `kindHref`, aktualizacja `docs/history.md`.

## 4. Decyzje

- Versus zawodników (wspólne biegi, nowa tabela) na razie nie robimy.
- Później: przenieść History do lżejszego źródła (inna baza, JSON w repo albo SQLite). Na razie zostaje Supabase z cache.

Otwarte (w nawiasie propozycja): Medals drużynowe z zawodnikami? (najpierw kluby i nacje); Records i Medals tylko z zamkniętych sezonów? (tak).
