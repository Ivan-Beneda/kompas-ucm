# Overenie Kompasu UCM

K 18. 12. 2026 obsahuje Kompas 15 testov v Node.js a deväť scenárov v prehliadači. Overujú lokálne rozhranie a priložené dáta. Priechodnosť ulíc a aktuálnu dostupnosť budov treba overiť v teréne.

## Kontrola výpočtov a rozhrania

Stačí Node.js 24 alebo novší. Z koreňa repozitára spusti nasledujúci príkaz.

```sh
node --test tests/*.test.mjs
```

| Súbor | Počet | Čo sa kontroluje |
|---|---:|---|
| [catalogue.test.mjs](../tests/catalogue.test.mjs) | 4 | Dvojjazyčné údaje, odlišovanie SMS a SMŠ, nejasnosť H311, čísla ulíc, povolené odkazy a úpravy poradia |
| [walking.test.mjs](../tests/walking.test.mjs) | 8 | Uzly, hrany, body pri budovách a na trase, vzdialenosti, časy odchodu, prerušená sieť, medzimestské úseky a výrezy |
| [api.test.mjs](../tests/api.test.mjs) | 3 | Verejný katalóg, špecifické filtre, odmietnutie zápisu a oddelenie verejných súborov od vnútorných |

Pôvodná sada z 12. 12. 2026 obsahovala šesť testov peších trás. Dňa 18. 12. 2026 pribudli dva testy pre polohu bodu na trase a výpočet času odchodu.

Porovnanie prechádza 9 × 8 orientovaných dvojíc v oboch režimoch schodov. Referenciou je výstup Dijkstrovho algoritmu v Pythone v súbore [distances.json](../tests/distances.json). Nezávislá implementácia A* v JavaScripte musí dostať rovnakú dĺžku po zaokrúhlení na metre. Kontrola tiež vylúči každú hranu so schodmi v príslušnom režime.

## Testy v prehliadači

```sh
npm ci
npx playwright install chromium
npm run test:browser
```

Na Windows s nainštalovaným Microsoft Edge môžeš namiesto inštalácie Chromia použiť v PowerShelli tieto príkazy.

```powershell
npm ci
$env:CHANNEL = 'msedge'
npm run test:browser
```

[Testy v Playwright](../tests/browser.mjs) spustia lokálny server na voľnom porte. Pokrývajú deväť scenárov.

1. Hľadanie cez klávesnicu, diakritika, odkaz na správnu legendu, konflikt čísel a nasmerovanie na regionálny spoj.
2. Zmena tempa, vynechanie schodov, pohyb po mape, návrat k výrezu, prepnutie cieľa aj výmena smeru.
3. Uloženie a zmena poradia miest, načítanie zdieľaného plánu bez prepisu existujúceho, potvrdenie importu a vyprázdnenie.
4. Slovenčina aj angličtina pri 12 šírkach od 320 do 1 440 px. Test hľadá aj prekrytia interaktívnych značiek s ovládaním mapy a kontroluje posúvanie dialógov.
5. Nedostupné API, zakázané úložisko a tlačové zobrazenie samostatnej trasy a plánu.
6. Výpadok mapového súboru so zachovaným vyhľadávaním a zdrojmi.
7. Portfólio s vloženou aplikáciou rovnakej domény. Sleduje sa správa `lab-height` po načítaní a zmene šírky a poloha dialógu v zobrazenom výreze.
8. Dve karty s rovnakým plánom v slovenčine a angličtine. Zmena v druhej karte zachová vybrané ďalšie miesto a zruší staré potvrdenie vyprázdnenia. Skúška súbehu podrží zámok Web Locks, kým obe karty nezačnú zapisovať rovnakú verziu. Druhá úprava čaká na nové potvrdenie. Doplnené 13. 12. 2026.
9. Výpočet odchodu sa mení spolu s tempom. Ulica i dominanta sa dajú vybrať z klávesnice. Dvojitý návrat cez Escape obnoví zameranie. Tlač cesty na Nám. J. Herdu po úprave času zaberie jeden list A4 aj pri spustení z 288 px. Pri medzimestskom cieli chýba pole na peší odhad.

Doplnené 18. 12. 2026. Jednotkové testy zahŕňajú prechod cez polnoc, odmietnutie chybných časov a polohu bodov na príslušnej hrane všetkých 144 trás. Samostatná lokálna kontrola v Edge prešla počiatočnou mapou, nastavením príchodu, zoznamom bodov aj detailom mapy v šírkach 288, 375, 740, 956, 1 110 a 1 366 px. Automatická kontrola axe-core pri týchto 24 zobrazeniach nehlásila porušenie pravidiel. Úplná zhoda s WCAG ani priechodnosť v teréne sa tým nepotvrdzuje.

Karty pred zápisom porovnávajú aktuálne poradie s poslednou načítanou verziou. Prehliadače s podporou Web Locks vykonávajú porovnanie a zápis pod spoločným zámkom. Bez tejto podpory zostáva kontrola aktuálneho poradia, ktorá pri súčasnom zápise neposkytuje rovnakú záruku.

Každý scenár sleduje chyby stránky aj odchádzajúce požiadavky. Pri hľadaní sa použije syntetický vstup. Test zlyhá, ak sa objaví v URL, hlavičke alebo tele požiadavky. Na kontrolu nasadenej verzie nastav `QA_BASE` na koreň domény, napríklad `https://ivan-beneda.vezen.chatgpt.site`. Testy doplnia cestu `/play/kompas-ucm/`. Samostatná lokálna skúška vloženého rámca sa v tomto režime preskočí.

## Obnova mapových dát

[Kompilátor](../tools/campus.py) vyžaduje Python 3.11 alebo novší a používa len štandardnú knižnicu. Na spustenie mapy či testov Node.js ho netreba. Na samostatnú replikáciu výpočtov sú potrebné pôvodné výrezy, ktoré sa do Git repozitára nepridávajú.

```sh
python tools/campus.py --cache .cache --check
```

V priečinku `.cache` hľadá súbory `kompas-streets.json`, `kompas-places.json`, `kompas-outlines.json` a `kompas-trnava.json`. Voľbu `--cache` možno použiť opakovane. SHA-256 vstupov aj požadovaná časová pečiatka sú uložené v skripte. Ak sú súbory totožné s overenou verziou, `--check` prepočíta mapu a referenčné vzdialenosti a porovná ich s obsahom repozitára bajt po bajte.

Voľba `--fetch` odošle priložené dopyty na verejný Overpass pre chýbajúce výrezy. Služba sa priebežne aktualizuje. Pôvodný stav nemusí byť znova dostupný a zmenený vstup kompilátor odmietne. Pri aktualizácii treba najprv skontrolovať nové podklady, spoje, priradenie budov, obmedzenia vstupu a testovacie očakávania. Až po kontrole novej verzie má zmysel meniť odtlačky. Príkaz bez `--check` vytvorí výstupy zo schválených vstupov.

Priložené súbory sa dajú samostatne overiť aj bez prístupu na Overpass.

| Súbor | SHA-256 |
|---|---|
| [web/streets.json](../web/streets.json) | `9a25c65fae774dd738cb32392022372dcb4ce1d063a4478c8b3fa5b58e3df3cb` |
| [tests/distances.json](../tests/distances.json) | `72b8d54f0fc083d2f04b888b7bcd69b1c7643d4fd2b355350cd8589293416308` |
