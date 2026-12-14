# Nations: rozgrywki reprezentacji narodowych

Opis zasad rozgrywek i status implementacji. Kolejne rozgrywki (Cup, Individual, Tournaments, ligi regionalne) opisujemy tym samym schematem (patrz "Szablon" na końcu).

## Zasady wspólne

- Uczestnicy: 8 narodów (pisownia wg `sports/speedway/data/season-1/nations.json`): Arkadia, Arvia, Celtia, Costalia, Gotavia, Montania, Rivia, Rotan.
- Filtry w UI: `kind=nation`, druga linia `competition=league|junior|games|fours|pairs`, dla `fours` i `pairs` trzecia linia `category=senior|junior`. Linie filtrów są przewijane poziomo.
- Identyfikator rozgrywek (tag) ma postać `<kind>-<competition>`: `nation-league`, `nation-junior`, `nation-games`, `nation-fours`, `nation-junior-fours`, `nation-pairs`, `nation-junior-pairs`. Każdy mecz w danych ma pole `competition` z tym identyfikatorem. Wyniki i statystyki zawodników są liczone osobno dla każdego tagu (punkty z `nation-league` nie mieszają się z `nation-junior`).
- Tournaments (Pairs i Fours) to osobny turniej klubowy (`tournaments-pairs`, `tournaments-fours`), nie mylić z `nation-pairs` i `nation-fours`. Ma własny dokument.
- Format w danych per sezon: definicja rozgrywek (liczba uczestników, typ formatu, liczba kolejek, zasada rozstawienia, gospodarz) jest zapisana jako dane danego sezonu, a nie na sztywno w kodzie (`matchFormat` leży w `sports/speedway/data/season-1/match-formats.json`). Zmiana schematu (nowe rozgrywki, inny format) od wybranego sezonu to nowa definicja. Wcześniejsze sezony zachowują swój format i historię.
- Skład: reprezentacja narodu (ok. 10 zawodników wybieranych na starcie sezonu, osobne zadanie). W rozgrywkach juniorskich tylko juniorzy.
- Tabele biegowe (kolejność zawodników w biegach): League i Junior `docs/match-format/nation-league.md`, 4Teams `four-team.md`, Pairs `pairs-8.md`.
- Punktacja tabel i rozstrzyganie remisów: jak w lidze klubowej, do czasu osobnej decyzji.
- Daty: na razie brak. Mecze są symulowane ręcznie (docelowo realtime), kolejność wyznacza numer kolejki lub rundy. Daty lub kalendarz sezonu to osobne zadanie.
- Gospodarz (Games): rozgrywki w stylu Euro w jednym miejscu. Dla turnieju wybierane jest miasto i stadion, w danych sezonu pole `host`, w UI "Host: TBD" do czasu wyboru. Gospodarzy 4Teams i Pairs opisują ich sekcje.

## League (`nation-league`)

- Format: 8 narodów, jedna grupa, każdy z każdym dwa razy (mecz i rewanż), 14 kolejek po 4 mecze, razem 56 meczów.
- Widok: taby Table (jedna tabela), Fixtures (kolejki 1-14), Stats, History.
- Statystyki zawodników z tagiem `nation-league`.
- Id meczów: `nation-league-regular-<round>-<match>`.

## Junior (`nation-junior`)

- Format identyczny jak League (56 meczów, 14 kolejek), ale w składach tylko juniorzy.
- Widok i statystyki jak League, tag `nation-junior`.
- Id meczów: `nation-junior-regular-<round>-<match>`.

## Games (`nation-games`, trofeum Cup)

- Rozstawienie wg rankingu (wstążka): pozycje 1-8 dzielone na grupy A = 1, 4, 5, 8 oraz B = 2, 3, 6, 7. Źródło rankingu: końcowa tabela `nation-league` z tego samego sezonu (do potwierdzenia). Do czasu jej rozstrzygnięcia w terminarzu widać "Seed n". W danych można ręcznie podać kolejność rozstawienia (do testów).
- Faza grupowa: w grupie każdy z każdym raz, 3 kolejki po 2 mecze, razem 12 meczów.
- Faza pucharowa: dwa półfinały (1. miejsce A vs 2. miejsce B, 1. miejsce B vs 2. miejsce A), mecz o 3. miejsce (przegrani półfinałów), finał (zwycięzcy półfinałów). Razem 16 meczów w rozgrywkach.
- Gospodarz: jedno miasto i stadion dla całego turnieju (patrz Zasady wspólne).
- Przyjęto (do potwierdzenia): grupy są wpisane ręcznie w `nation-games.json` (A = ARK, COS, GOT, ROT; B = ARV, CEL, MON, RIV), tabela biegowa `nation-league`, składy jak w League (7 z kadry). Remis w półfinale: awansuje zwycięzca grupy (gospodarz meczu), do czasu biegu dodatkowego. Tabela grupy: punkty, bilans małych punktów, małe punkty.
- Widok: tab Groups (osobna tabela dla każdej grupy i jej terminarz), tab Final (drabinka: półfinały, mecz o 3. miejsce, finał).
- Id meczów: `nation-games-group-<round>-<match>`, `nation-games-semi-<n>`, `nation-games-third`, `nation-games-final`.

## 4Teams (`nation-fours`, `nation-junior-fours`)

- Uczestnicy: 8 narodów. Dwie osobne rozgrywki: Seniors (`nation-fours`, skład Open) i Juniors (`nation-junior-fours`, tylko juniorzy). W UI `category=senior|junior`.
- Format: 2 półfinały po 4 narody, 2 najlepsze z każdego do finału. 3 mecze na kategorię.
- Rozstawienie: półfinał 1 = pozycje 1, 4, 5, 8, półfinał 2 = 2, 3, 6, 7. Źródło: końcowa tabela `nation-league`, a gdy nierozstrzygnięta, `seedOrder` z definicji.
- Mecz: klasyczny czwórmecz, 20 biegów, `docs/match-format/four-team.md`. Skład 4 plus rezerwowy. Litery A-D losowane.
- Punktacja i remisy w meczu: według dokumentu formatu.
- Klasyfikacja końcowa (przyjęto): 1-4 z finału, 5-6 to trzecie miejsca z półfinałów, 7-8 czwarte (w parze wg punktów w półfinale, potem wg rozstawienia).
- Gospodarz: jeden na cały turniej (pole `host` w definicji).
- Widok: Table (półfinały, finał, klasyfikacja 1-8), Fixtures (3 karty), Stats, History.
- Statystyki: osobno dla każdego z dwóch tagów.
- Id meczów: `nation-fours-semi-<n>`, `nation-fours-final`, `nation-junior-fours-semi-<n>`, `nation-junior-fours-final`.

## Pairs (`nation-pairs`, `nation-junior-pairs`)

- Uczestnicy: 8 narodów, po 2 zawodników i rezerwowy. Seniors (`nation-pairs`) i Juniors (`nation-junior-pairs`).
- Format: jeden turniej, 28 biegów (każda para z każdą raz) i 2 biegi dodatkowe o 3. i 1. miejsce, `docs/match-format/pairs-8.md`.
- Punktacja biegu 4-3-2-0. Miejsca 1-4 z biegów dodatkowych, 5-8 z tabeli po 28 biegach.
- Gospodarz: pole `host` w definicji.
- Widok: Table (klasyfikacja 8 narodów), Fixtures (karta turnieju), Stats, History.
- Statystyki: osobno dla każdego z dwóch tagów.
- Id meczów: `nation-pairs-final`, `nation-junior-pairs-final`.

## Do ustalenia

- Źródło rankingu do rozstawienia w Games (propozycja: końcowa tabela `nation-league` z tego samego sezonu).
- Wybór gospodarza w Games (losowanie, rotacja, ręcznie).
- Punktacja tabel i remisy (do czasu decyzji jak w lidze klubowej).
- Awanse i spadki (brak w Nations).
- Powiązanie z trofeami na kartach: League = `nation-league`, Cup = `nation-games`, Junior = `nation-junior`, Pair = `nation-pairs`, 4Team = `nation-fours` (liczenie dla seniorów i juniorów).
- Kalendarz sezonu (osobne zadanie).

## Status implementacji

| Rozgrywki | Terminarz i widoki        | Tabela biegowa | Symulacja |
| --------- | ------------------------- | -------------- | --------- |
| League    | zrobione                  | zrobiona       | tak       |
| Junior    | zrobione                  | zrobiona       | tak       |
| Games     | terminarz i tabele grup   | nation-league  | tak       |
| 4Teams    | do zrobienia              | opisana        | nie       |
| Pairs     | do zrobienia              | opisana        | nie       |

Zadania dla 4Teams i Pairs: `docs/tasks/nation-fours-pairs.md`.

## Szablon opisu rozgrywek (do kolejnych)

Uczestnicy, Format, Kolejki lub rundy, Punktacja i tie-break, Awanse, Statystyki (tag), Tabela biegowa, Widok w UI, Id meczów, Status.
