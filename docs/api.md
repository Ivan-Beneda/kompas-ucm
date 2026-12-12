# Verejný katalóg a odkazy

Rozhranie k 12. 12. 2026. Modul [web/api.js](../web/api.js) exportuje `makeEndpoint(raw)`. Dostane údaje z [places.json](../web/places.json) a vráti synchrónnu funkciu `Request → Response` pre Node.js alebo Worker. V ukážke sa použije cesta `/play/kompas-ucm/api/kompas`. Lokálne je základom `http://127.0.0.1:4203`.

## Požiadavky

| Požiadavka GET | Výsledok |
|---|---|
| [`/api/kompas`](http://127.0.0.1:4203/api/kompas) | Verzia a celý dvojjazyčný katalóg |
| [`/api/kompas?place=herdu`](http://127.0.0.1:4203/api/kompas?place=herdu) | Hlavná budova, doložené kódy a príslušné zdroje |
| [`/api/kompas?room=SMS35`](http://127.0.0.1:4203/api/kompas?room=SMS35) | Jeden presne zhodný vzorový kód, budova a zdroje |
| [`/api/kompas?room=SM%C5%A021`](http://127.0.0.1:4203/api/kompas?room=SM%C5%A021) | Vzorový kód SMŠ21 v Špačinciach |

Server prijíma GET a HEAD. Funguje bez registrácie a neposkytuje zápis. Odpovede GET sú vo formáte JSON s kódovaním UTF-8. Pri HEAD sa telo nevracia. Úspešná odpoveď umožňuje verejnú medzipamäť na jednu hodinu. Pri chybovej odpovedi modulu sa používa `no-store`.

Kódy sú citlivé na veľké písmená a diakritiku. Server povoľuje iba jednu formu dopytu naraz. Neznámy parameter, zdvojený kľúč, kombinácia filtrov alebo časť URL od otázniku dlhšia ako 96 znakov vyvolá 400. Neznáme miesto alebo kód vráti 404. Nepodporovaná metóda vráti 405. Priamo vo webovej aplikácii sa hľadá aj bez diakritiky a podľa názvu budovy. Táto funkcia beží lokálne.

Výsledok pre konkrétny kód môžeš prečítať takto.

```js
const response = await fetch('/api/kompas?room=SMS35');
if (!response.ok) throw new Error(String(response.status));
const { place, rooms, sources } = await response.json();
console.log(place.address, rooms[0].door, rooms[0].level, sources.legend.url);
```

V plnom katalógu sú `places` a `rooms` polia a `sources` je slovník odkazov. Výber jedného miesta alebo kódu vracia jeden objekt `place`, pole `rooms` a príslušnú časť `sources`. `version` je deň kontroly podkladov. Pri preložených názvoch, vysvetleniach a upozorneniach je na prvom mieste slovenčina a na druhom angličtina. Názvy ulíc zostávajú v slovenčine. Poschodie `0` znamená prízemie. Ak poschodie nie je doložené, pole `level` sa vynechá.

## Odkazy do aplikácie

Jazyk rozhrania určuje `?lang=sk` alebo `?lang=en`. Bez tejto voľby sa zobrazí slovenčina. Na konkrétnu trasu alebo plán odkazuje časť za znakom `#`.

| Príklad | Význam |
|---|---|
| `?lang=sk#room=SMS35` | Vzorová miestnosť, predvolený štart na stanici |
| `?lang=en#to=smartlab` | SmartLab s anglickým opisom |
| `?lang=sk#from=spacinska&room=UCPC611` | Cesta zo zastávky na vyučovanie |
| `?lang=sk#from=herdu&to=vjame` | Presun medzi budovami |
| `?lang=sk#plan=station,herdu,vjame` | Náhľad plánu bez automatického prepísania uložených miest |

Pri zostavovaní odkazu použi `encodeURIComponent` na kód miestnosti. Povolené miesta sú `station`, `spacinska`, `poliklinika`, `herdu`, `hajdoczyho`, `vjame`, `smartlab`, `bucianska`, `skladova`, `spacince` a `piestany`. Plán v odkaze má 2 až 12 zastávok. Susedné miesta musia byť rôzne. Odkaz na plán nezahŕňa čísla učební, vlastné texty, tempo ani nastavenie schodov.

Fragment URL sa neposiela v HTTP požiadavke na stránku. Je však čitateľný pre každého, komu používateľ poskytne odkaz, aj pre skripty v kontexte stránky. V prehliadači alebo jeho histórii môže zostať uložený. Priamy dopyt na verejné API s parametrom `room` je bežná HTTP požiadavka a môže sa objaviť v záznamoch hostiteľa. Rozhranie pri písaní textu takýto dopyt neposiela.

Aplikácia pri uložení plánu používa iba kľúč `kompas-ucm.stops/1` v úložisku `localStorage`. Obsahom je JSON pole povolených identifikátorov. Ak prehliadač úložisko blokuje, plán funguje v pamäti do obnovenia stránky. Externé mapy, cestovné poriadky a zdroje sú samostatné odkazy bez údajov z vyhľadávania.
