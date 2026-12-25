# Cykl

Spis abonamentów i subskrypcji w przeglądarce. Pokazuje średni koszt na miesiąc, sumę na rok i kwotę płatności z najbliższych 30 dni (razem z jedną zaległą odnową, jeśli data już minęła).

Dane zostają w `localStorage` tej przeglądarki. Aplikacja niczego nie wysyła.

## Jak używać

1. Dodaj pozycję: nazwa, kwota jednej płatności w złotych, okres, data następnej płatności i kategoria.
2. Sprawdź karty na górze oraz udział kategorii w koszcie miesięcznym.
3. Po opłaceniu kliknij **Opłacone**. Data przeskoczy o jeden okres, a jeśli była zaległa — do najbliższego terminu, który nie jest w przeszłości.
4. **Wstrzymaj** pozycję, której nie chcesz wliczać, ale nie chcesz kasować (karnet na pauzie, anulowany okres próbny).
5. Wyeksportuj listę do JSON i wczytaj ją później na innym urządzeniu. Import dopisuje pozycje.

Tydzień jest przeliczany jako kwota × 52 ÷ 12, kwartał jako ÷ 3, rok jako ÷ 12. To średnia, nie kalendarz obciążeń. „Do zapłaty” liczy realne odnowienia w oknie 30 dni.

## Działanie bez sieci

Nie ma zewnętrznego API. Brak internetu nie zmienia obliczeń ani zapisanej listy. Błąd odczytu `localStorage` jest komunikowany i nie nadpisuje uszkodzonych danych, dopóki lista nie zostanie wyczyszczona albo zaimportowana.

## Wersja live

https://piolunson.github.io/2026-12-25-cykl/

## Licencja

MIT
