# Kompas UCM

[Otvoriť mapu](https://ivan-beneda.vezen.chatgpt.site/play/kompas-ucm/?lang=sk) · [English demo](https://ivan-beneda.vezen.chatgpt.site/play/kompas-ucm/?lang=en) · [Portfolio](https://ivan-beneda.vezen.chatgpt.site/?p=kompas-ucm)

**SMS35 a SMŠ21 sú v rôznych obciach.** Kompas spojí kód z rozvrhu s adresou a verejným zdrojom. Pri cestách po Trnave ukáže pešiu trasu, odhad času podľa tempa a úseky s vyznačenými schodmi. Pomáha pripraviť si deň s výučbou na viacerých miestach.

![Kompas UCM s pešou trasou zo stanice na Námestie J. Herdu](docs/preview.webp)

[Mapa v mobile](docs/phone.webp) · [Cesta do Špačiniec](docs/regional.webp) · [Údaje a výpočty](docs/metodika.md) · [Verejné API a odkazy](docs/api.md) · [Testovanie](docs/tests.md)

## Vyskúšaj za minútu

1. V poli **Kam ideš?** zadaj [SMS35](https://ivan-beneda.vezen.chatgpt.site/play/kompas-ucm/?lang=sk#room=SMS35). Uvidíš seminárnu miestnosť S 3.5 na treťom poschodí hlavnej budovy. Otvor **Detail a zdroje** a porovnaj výsledok s legendou FPV.
2. Zo železničnej stanice k hlavnej budove vychádza pri tempe 4,8 km/h približne 24 minút. Ak máš byť na mieste o 8.00 a chceš päť minút na nájdenie učebne, zo stanice treba vyraziť približne o 7.31. Uprav čas, rezervu alebo tempo. Otvor odhad trasy a vyber ulicu či dominantu. Číslovaný bod ukáže jej polohu na pešej trase. Escape ťa vráti k rovnakému bodu v zozname.
3. Zvoľ **Pridať do plánu**. Pridaj V Jame a potom Špačince. Plán obsahuje poradie miest a pešie časy jednotlivých úsekov. Medzimestskú časť si over v cestovnom poriadku. Plán sa dá vytlačiť aj zdieľať odkazom.
4. Vyhľadaj [SMŠ21](https://ivan-beneda.vezen.chatgpt.site/play/kompas-ucm/?lang=sk#room=SM%C5%A021). Pre cestu do Špačiniec si všímaj zastávku **Špačince, ZŠ**. Zastávka Špačinská je priamo v Trnave.

Kláves **/** otvorí hľadanie. Šípkami vyber výsledok, klávesom Enter ho potvrď a klávesom Escape zatvor ponuku. Na zameranej mape posúvaj výrez šípkami, cez **+** a **−** zmeň mierku. Kláves Home vráti celú trasu.

## Lokálne spustenie

Stačí Node.js 24 alebo novší. Verejná časť je napísaná v JavaScripte bez externých balíkov. Server používa rozhrania Node.js a Web API.

```sh
node server.mjs
```

Otvor [localhost na porte 4203](http://127.0.0.1:4203/). Port sa dá zmeniť premennou prostredia `PORT`. Samotné otvorenie súboru HTML cez správcu súborov nestačí. Prehliadač načítava lokálne moduly a JSON cez HTTP alebo HTTPS.

```sh
npm test
npm ci
npx playwright install chromium
npm run test:browser
```

Ak máš Edge, inštaláciu Chromia môžeš preskočiť. V PowerShelli pred posledným krokom nastav `$env:CHANNEL = 'msedge'`. Ďalšie možnosti sú v [návode na testovanie](docs/tests.md).

## Čo je vnútri

- Katalóg má **11 miest** a **21 príkladov kódov** zo zdrojov FPV a FMK. Pri neoverenom čísle sa môže zobraziť budova podľa začiatku kódu. Poschodie sa vtedy nedopĺňa.
- [Kompilátor v Pythone](tools/campus.py) vyberá použiteľnú časť pešej siete a obrysy budov z dát OpenStreetMap. [A* v prehliadači](web/walking.js) pracuje s 22 190 uzlami a 25 466 obojsmernými hranami. Pripravených je deväť východiskových alebo cieľových bodov v Trnave.
- [Mapa v SVG](web/map.js) rozmiestňuje popisy podľa mierky a voľného miesta. Má vlastné kresby trnavských dominánt. Po načítaní sa dá meniť trasa aj bez ďalších požiadaviek na mapový server.
- [API iba na čítanie](web/api.js) má rovnaké rozhranie pre Node.js aj prostredie s objektmi `Request` a `Response`. Pri výpadku API sa načíta priložený katalóg. Ak nie je dostupná mapa, vyhľadávanie adries zostane funkčné.

## Hranice použitia a súkromie

Nezávislý portfóliový projekt s pomocou AI. UCM ani jej fakulty aplikáciu neprevádzkujú. Katalóg bol skontrolovaný **12. 12. 2026**. Miesto výučby si potvrď v rozvrhu. Mapa vedie k približným bodom pri budovách a zastávkach. Neoveruje dvere, momentálne uzávery, bezpečnosť priechodov ani bezbariérovosť.

Vyhľadávanie prebieha v prehliadači. Aplikácia nepoužíva polohu zariadenia ani účet AIS. Po uložení plánu zostane v lokálnom profile prehliadača iba poradie verejných miest. Iný používateľ rovnakého profilu ho môže vidieť. Karty s otvoreným Kompasom si načítajú nové poradie. Ak príde zmena počas úpravy, skontroluj zastávky a podľa potreby pridanie zopakuj. Zdieľaný odkaz na trasu môže obsahovať konkrétny kód zo zoznamu príkladov. Odkaz na plán obsahuje iba identifikátory miest. Podrobnosti vysvetľuje [opis odkazov](docs/api.md).

Pri súbežnom zápise môžu karty krátko vidieť rôzne verzie údajov. Aplikácia v prehliadačoch s [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/LockManager/request) po zápise podrží zámok ešte 100 ms. Počas toho sa už nové údaje zobrazujú. Ďalšia karta pred zápisom znova porovná obsah. Ide o obmedzenie rizika, [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html) nezaručuje transakcie medzi kartami. Bez podpory zámkov zostáva len kontrola pred zápisom.

Mapové údaje a odvodená sieť © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Podklady a licencie písiem](docs/metodika.md) sú súčasťou repozitára.

## English

An independent bilingual guide to UCM locations. Look up a timetable code, compare walks in Trnava, or plan a regional trip to Špačince or Piešťany. Walking estimates use an embedded OpenStreetMap extract. Set your arrival and a few minutes to find the room. Open the walking estimate to locate a landmark along the route, then use Escape to return to the same entry in the list. Arrival and buffer settings stay in this tab. The guide stores only an ordered list of public place IDs when you save a plan. Open tabs follow that order. If another tab changes the list during an edit, review the new order and retry the pending change. The edit lock gives the browser time to deliver storage changes before another tab writes. Cross-tab storage remains best-effort. Confirm room changes with your faculty and live connections with the operator. Run `node server.mjs` with Node.js 24 or later and open [the English interface](http://127.0.0.1:4203/?lang=en).
