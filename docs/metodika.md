# Ako vzniká trasa a čo možno overiť

Stav katalógu k **12. 12. 2026**. Kompas je nezávislý študentský projekt. Údaje z podkladov školy, odvodené vzdialenosti a poznámky o neistote sa zobrazujú oddelene. V aplikácii nie sú údaje o konkrétnych študentoch ani rozvrhy účtov.

## Budovy a učebne

[Manuál FPV na rok 2026/27, s. 9](https://fpv.ucm.sk/files/sk/student/manual_pre_prvakov_fpv_ucm_2026_2027_final.pdf#page=9) spája pracoviská s adresami v Trnave a Špačinciach. Päť odkazov na mapu v [katalógu](../web/places.json) pochádza priamo z QR kódov na tejto strane. Ide o [Nám. J. Herdu](https://maps.app.goo.gl/xqGHtzaceaV2vYtW8), [Hajdóczyho](https://maps.app.goo.gl/REFKci9qZBVVUZP86), [V Jame](https://maps.app.goo.gl/orMkkF3gCiBFmtYA6), [SmartLab](https://maps.app.goo.gl/YoVyCiwt4NoNYbQA6) a [Špačince](https://maps.app.goo.gl/MbnmcgCTCRZYth5b8). Otvárajú sa až po kliknutí. Podklad vlastnej mapy pochádza z OpenStreetMap.

| Čo overiť | Použitý podklad |
|---|---|
| Špačinská, Poliklinika a Špačince, ZŠ | [Manuál FPV, s. 10](https://fpv.ucm.sk/files/sk/student/manual_pre_prvakov_fpv_ucm_2026_2027_final.pdf#page=10) |
| Vchod do SmartLabu a poschodie učebne | [Manuál FPV, s. 22](https://fpv.ucm.sk/files/sk/student/manual_pre_prvakov_fpv_ucm_2026_2027_final.pdf#page=22) |
| Kódy a názvy miestností FPV | [Legenda rozvrhov, s. 1](https://fpv.ucm.sk/files/sk/oznamy/legenda_k_rozvrhom.pdf#page=1) a [príklady na s. 2](https://fpv.ucm.sk/files/sk/oznamy/legenda_k_rozvrhom.pdf#page=2) |
| Skladová, V Jame a Nám. J. Herdu | [Kontakty FMK](https://fmk.ucm.sk/sk/faculty/kontakt/kontakty-fmk.html) a [prvý semester na FMK](https://fmk.ucm.sk/sk/studuj-fmk/bakalarske-magisterske-studium/prvy-semester/) |
| Bučianska 4/A a Rázusova 14 | [Kontakty UCM](https://www.ucm.sk/sk/univerzita/kontakt/), [kampus FZV](https://fzv.ucm.sk/sk/studuj-fzv/bakalarske-magisterske-studium/kampus-trnava-piestany/) a staršia [mapa UCM 2025, s. 12](https://www.ucm.sk/images/sk/prvy-rok-ucm/2025_welcome-day-handbook-ucm.pdf#page=12) |
| Dočasná knižnica UCM a umiestnenie knižníc FMK a FZV | [Centrum informačných zdrojov UCM](https://ciz.ucm.sk/sk/referaty/kniznica/) |
| Cestovné poriadky | [Mesto Trnava](https://www.trnava.sk/stranka/mobilita), [ARRIVA Trnava](https://arriva.sk/trnava/regionalna-doprava/cestovne-poriadky/) a [CP.sk](https://cp.sk/vlakbusmhd/spojenie/) |

### Rozdiely medzi zdrojmi a chýbajúce údaje

- Zoznam obsahuje výber 21 presných príkladov. Kódy s jednoznačnou predponou môžu naznačiť budovu. Pri takom výsledku Kompas neuvádza číslo dverí ani poschodie. V Špačinciach nepremieňa všeobecný údaj o dvoch poschodiach na tvrdenie o konkrétnej učebni.
- V legende FPV sú pri jednej zasadacej miestnosti naraz **ZMH331** a **H311**. Pri oboch vstupoch sa zobrazí ten istý rozpor. Presné dvere má potvrdiť fakulta. **SMS35** smeruje do Trnavy, **SMŠ21** do Špačiniec. Pri hľadaní môže aplikácia ponúknuť samostatne označený variant s inou diakritikou.
- Pri označení **OKO** smeruje trasa k hlavnému objektu na námestí. Adresu kina nemožno zamieňať s presnou polohou vstupu do hlavnej budovy.
- Staršie materiály uvádzajú pri knižnici Hajdóczyho. Pre dočasné umiestnenie má prednosť aktuálna [stránka knižnice](https://ciz.ucm.sk/sk/referaty/kniznica/) s adresou V Jame 3. Podľa [informácie UCM zo 17. 8. 2026](https://www.ucm.sk/sk/vsetky-novinky/prorektor-brnik-verim-rezime-rekonstrukcie-budeme-fungovat-posledny-akademicky-rok.html) a manuálu FPV bola plná prevádzka na Hajdóczyho plánovaná od letného semestra 2026/27. Dátum otvorenia tým nie je potvrdený.
- Ten istý rozhovor opisuje postupný presun FZV v Piešťanoch. Rázusova 14 je kontaktná adresa a miesto knižnice. Pri výučbe má prednosť aktuálny rozvrh.
- Spoje sa môžu meniť. Aplikácia nevydáva čísla liniek, odchody ani trvanie medzimestských presunov za aktuálny cestovný poriadok. Rozlišuje presuny v Trnave a cesty medzi Trnavou, Špačincami a Piešťanmi.

### Odlišovanie verzií

Odtlačky SHA-256 súborov PDF pri kontrole 12. 12. 2026 umožňujú zistiť, či škola neskôr zmenila súbor na rovnakej adrese. PDF nie sú priložené v repozitári.

| Dokument | SHA-256 |
|---|---|
| Manuál FPV 2026/27 | `59d9340b54735e595d2aebb70591d797cfb3e31248310bfcfc57c3f6db6e5a6f` |
| Legenda rozvrhov | `10ff0f2c68795f2ea27bb6ff386ca70179ff67863cd33fabb5e136c4e14752ed` |
| Sprievodca UCM 2025 | `33804840f971d2d22d3cc874895759f5014ae5949f2d10f39aa1d778642d99de` |

## Kartografia

Mapové údaje © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Výrez má spoločnú časovú pečiatku **2026-12-11T21:21:20Z**. Získaný bol cez [Overpass](https://ovp.dresel.systems/api/interpreter) štyrmi verejnými dopytmi pre [sieť ulíc](../tools/streets.overpassql), [body](../tools/places.overpassql), [obrysy](../tools/outlines.overpassql) a [zástavbu Trnavy](../tools/trnava.overpassql). Vlastné SVG kresby vyznačujú dominanty schematicky. Pomocným zdrojom o stavbách je [mesto Trnava](https://www.trnava.sk/stranka/historia-a-pamiatky).

[Odvodená databáza](../web/streets.json) aj [referenčné vzdialenosti](../tests/distances.json) sa poskytujú podľa [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Obe sú súčasťou repozitára. Kompilátor vypúšťa nesúvisiace značky a individuálne údaje, premieta súradnice na metre, vyberá použiteľnú sieť a odvodzuje polohy popisov. V aplikácii sa nesťahujú cudzie mapové dlaždice.

Poloha budovy sa aproximuje bodom na strane orientovanej k ulici. Bod sa priradí k najbližšiemu uzlu najväčšieho prepojeného komponentu. V tejto verzii je každý posun kratší než 20 m. Zastávky sú reprezentované jedným označníkom. Pri cestovaní treba overiť aj smer.

| ID | Objekt OSM | ID | Objekt OSM |
|---|---|---|---|
| `station` | [way 164778402](https://www.openstreetmap.org/way/164778402) | `herdu` | [way 169182273](https://www.openstreetmap.org/way/169182273) |
| `hajdoczyho` | [way 169182272](https://www.openstreetmap.org/way/169182272) | `smartlab` | [way 164480931](https://www.openstreetmap.org/way/164480931) |
| `vjame` | [way 82278293](https://www.openstreetmap.org/way/82278293) | `bucianska` | [way 82278865](https://www.openstreetmap.org/way/82278865) |
| `skladova` | [way 163025175](https://www.openstreetmap.org/way/163025175) | `spacinska` | [node 1542194008](https://www.openstreetmap.org/node/1542194008) |
| `poliklinika` | [node 2975371452](https://www.openstreetmap.org/node/2975371452) | | |

### Od súradníc k času

1. [Kompilátor](../tools/campus.py) vymedzuje centrum Trnavy obdĺžnikom od 48,364° do 48,397° s. š. a od 17,558° do 17,612° v. d. Používa miestnu ekvidištančnú valcovú projekciu s referenčnou rovnobežkou 48,38° a polomerom 6 371 008,8 m. Body zaokrúhľuje na metre. Kresba zástavby vynecháva pôdorysy menšie než 40 m².
2. Ako pešie spojnice slúžia najmä chodníky, pešie ulice, cesty pre chodcov a schody. Algoritmus rešpektuje vybrané značky obmedzeného vstupu a vynecháva napríklad cesty vo výstavbe, schodiská pri zapnutom filtri, jednosmerné pešie úseky a hlavné automobilové komunikácie. Z miestnych ulíc povoľuje vybrané úseky s nižšou dopravnou záťažou. Podmienky sú v metódach `permitted` a `walk`.
3. Po výbere najväčšieho komponentu ostáva **22 190 uzlov a 25 466 obojsmerných hrán**. Vzdialenosť je euklidovská. Dva rôzne uzly so zhodnou zaokrúhlenou polohou majú z technických dôvodov minimálnu dĺžku hrany 0,1 m.
4. [A* v prehliadači](../web/walking.js) používa vzdušnú vzdialenosť do cieľa ako dolný odhad. Pre vyhľadávanie majú chodníky násobok 1, miestne ulice 1,35 a schody 1,8. Tieto zvolené váhy uprednostňujú jasne označené pešie úseky. Do zobrazenej dĺžky sa počíta skutočná geometrická dĺžka vybratej cesty bez násobkov.
5. Pre jeden presun platí `minúty = ceil(metre × 60 / (tempo × 1000))`. Tempo je 3,6, 4,8 alebo 6 km/h. Predvolené tempo 4,8 km/h znamená 80 m za minútu. Celkový čas je súčtom už zaokrúhlených odhadov jednotlivých presunov. Regionálne úseky sú osobitne uvedené a nezapočítajú sa.
6. Zoznam orientačných bodov vychádza z pomenovaných prechádzaných úsekov, schodov a vybraných dominánt vo vzdialenosti menšej než 65 m od geometrie trasy. Je to pomôcka pri plánovaní. Nezahŕňa navigáciu odbočku po odbočke.

Zo stanice po Nám. J. Herdu vychádza **1 883 m** v bežnom režime a **1 885 m** s vylúčením označených schodov. Zmena môže byť väčšia na iných trasách. Pri ceste zo stanice do budovy V Jame sú to **2 006 m** a **2 103 m**. Obe porovnania sa týkajú bodov pešej siete. Terénne meranie neprebehlo. Chýbajúci údaj v mape môže spôsobiť obchádzku alebo nevhodnú voľbu úseku. Neoverujeme bezbariérovosť, stavebné uzávery, nástupištia ani vnútro budov.

### Odchod zo stanice a čítanie mapy

Pri kontrole 18. 12. 2026 sa zhodovali odtlačky troch PDF z tabuľky vyššie s uloženými SHA-256. Išlo o manuál FPV 2026/27, legendu rozvrhov a príručku UCM z roku 2025. Zhoda súborov neoveruje dnešnú prevádzku budov.

- **Kedy vyraziť.** Od zadaného času odčítame rezervu na nájdenie učebne a potom zaokrúhlený čas chôdze. Pri 1 883 m a tempe 4,8 km/h to pre 8.00 s rezervou päť minút dáva 7.55 pri budove a 7.31 odchod. Výpočet pracuje s modelovým dňom dlhým 1 440 minút. Pri prechode cez polnoc označí predchádzajúci deň. Neberie do úvahy zmenu letného času ani čakanie na priechodoch. Zvolený čas ostáva v pamäti otvorenej karty. Po úprave sa dá vytlačiť pre jednu trasu. Zdieľané odkazy a uložený plán ho neobsahujú.
- **Kde je bod.** Číslo v zozname zodpovedá číslu na mape. Pre dominantu sa zvýrazní najbližší bod na trase, pre ulicu alebo schody začiatok úseku. Kumulatívna vzdialenosť určí hranu chodníka a pomer medzi jej koncami určí súradnice. Zobrazená vzdialenosť od štartu je zaokrúhlená na desiatky metrov. Zostávajúce minúty sú novým odhadom z daného miesta.
- **Orientácia bez farieb.** Zásadu spoločných názvov v popise aj na mape ilustruje [Legible London od TfL](https://tfl.gov.uk/info-for/boroughs-and-communities/legible-london). Kompas pridáva textový itinerár a zhodné číslovanie. Kláves Escape vráti zameranie na práve prezeraný bod a ďalšie Escape na odhad trasy. Podklady k obsluhe z klávesnice sú [W3C k textovým alternatívam](https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html) a [odporúčania pre modálne okná](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). Konzultované 18. 12. 2026.

## Vizuálne podklady

Farebnosť a typografia vychádzajú z [dizajn manuálu UCM, PDF v balíku ZIP](https://www.ucm.sk/files/sk/centra-podpory/oddelenie-prace-verejnostou/pre-media/design_guidelines.zip), najmä zo strán 46 a 58–59. Použité sú žltá `#ebd24b`, tmavá `#3d3935`, zelená FPV `#72c593` a ružová FMK `#ec008c`. Značka s dvoma šípkami, piktogramy a ilustrácie sú vlastnými prvkami Kompasu. Oficiálne logo školy sa nepoužíva.

Písma sa načítavajú lokálne s licenciami [Encode Sans OFL](../web/encode-sans-OFL.txt) a [Encode Sans Condensed OFL](../web/encode-sans-condensed-OFL.txt). Na tvorbe rozhrania, kódu, testov a dokumentácie sa podieľala AI.
