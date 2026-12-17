URL: sezon to parametr season=1. Jest pomijany, gdy to domyślny, najnowszy zakończony sezon. Selektor pokazuje się tylko w History przy kind=league.
Brak linków: wiersze tabeli i karty meczów nie są klikalne. Id meczów sezonu 1 są takie same jak w sezonie 2, więc kliknięcie otworzyłoby mecz z bieżącego sezonu.
Brak dat: daty nie są pokazywane, bo plik historii ich nie przechowuje.
Nations: History dla kind=nation zostaje "w kolejnym kroku".
Kolejny sezon: uruchom pnpm dlx tsx scripts/build-league-history.ts --season season-2 (potrzebuje backups/season-2/). Potem dodaj "2" do HISTORY_SEASON_IDS i wpis w FILES w api/league-history.ts. Selektor i widok zadziałają bez zmian.
