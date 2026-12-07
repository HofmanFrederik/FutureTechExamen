# 🚁 Drone Academy

**Kinderen programmeren een drone door een game-wereld gebouwd uit 1000 drones.**

Hackathon MCT Future Technologies 2026, challenge "Smart drones":
*Make flying a drone smarter, safer or more fun, for someone who is not an expert pilot.*

---

## Probleem
Programmeren blijft abstract voor kinderen, en een drone besturen is te moeilijk voor wie geen pilot is.

## Oplossing
Een webapp waarin **iemand** (leerkracht, ouder, medeleerling, ...) een level tekent op de gsm, en een **leerling** met blokjes (zoals Scratch) een route programmeert. De route wordt eerst 1000 keer getest in een simulatie, daarna vliegt de drone. De server is gebouwd om daarvoor een echte Crazyflie aan te sturen.

## Idee en demo
| | Het level | De drone van de leerling |
|---|---|---|
| **Het eindproduct** | Echte drones hangen in de lucht en vormen het level | Echte drone vliegt erdoor |
| **De demo op de hackathon** | **Gesimuleerd**: het grote scherm toont het level met virtuele drones | **Gesimuleerd**: een nep-drone |

In de demo vliegt er dus geen echte drone: op het scherm zie je de nep-drone door het level vliegen.

## Hoe het werkt (demo)
1. ✏️ **Level bouwen**: de levelbouwer scant een QR-code en sleept op de gsm hoepels, munten, lava, muren en een finish in de vliegzone.
2. ✨ **De wereld bouwt zichzelf**: op het grote scherm vliegen 1000 virtuele drones naar hun plek en vormen het level, zoals de echte drones dat in het eindproduct zouden doen.
3. 🧩 **Programmeren**: de leerling bouwt een route met blokjes. Missies leren stap voor stap volgorde, afstand, hoogte, draaien en lussen.
4. 🎲 **1000x test**: 1000 kopieën vliegen de route met realistische drift. Resultaat: bv. "87% haalt de finish".
5. 🚁 **Vlucht**: na een veilige testvlucht mag het programma naar de drone. Op het scherm zie je zijn positie in de virtuele wereld. In de demo is dat de nep-drone; met `DRONE=real` stuurt de server een Crazyflie aan.
6. ⭐ **Score**: sterren, munten en een spook-drone van je vorige poging.

### Zo ziet het eruit
| Het grote scherm: blokjes, 3D-wereld en missies | De editor op de gsm |
|---|---|
| <img src="docs/screenshots/grote-scherm.png" alt="Het grote scherm met missie 7: links de blokjes, rechts de 3D-wereld uit drones en de STOP-knop" width="620"> | <img src="docs/screenshots/editor.png" alt="De gsm-editor met een level met muur, munt en finish in bovenaanzicht" width="200"> |

### Elementen in de wereld
| Element | Gemaakt van | Regel |
|---|---|---|
| 🟢 Hoepel | ±40 drones in een cirkel | Erdoor vliegen |
| 🪙 Munt | 1 gouden drone | Verzamelen voor punten |
| 🔥 Lava | Rode drones laag bij de grond | Raken = mislukt |
| 🧱 Muur | Raster van drones | Erover, eronder of rond |
| 🏁 Finish | Cirkel van drones op de grond | Erin landen = gewonnen |

## Veiligheid 🛑
- **Noodstop**: STOP-knop op het scherm en de **spatiebalk** laten de drone meteen landen.
- **Verbindingsverlies**: de drone landt automatisch.
- **Vliegzone**: elk commando wordt gecontroleerd, nooit boven de maximumhoogte van 150 cm en nooit buiten de zone.
- **Haalbaarheidscheck**: een level wordt eerst virtueel getest voor het gespeeld kan worden.
- **Batterij**: de drone vertrekt alleen met genoeg batterij (programma + 20 % reserve) en landt automatisch bij 10 %.
- **Obstakels**: een echte drone met Multi-ranger deck stopt en landt als er binnen 30 cm iets in zijn vliegrichting is.
- **Eerst testen**: "Vlieg met de drone" werkt pas na een veilige testvlucht van precies dat programma.
- **Batterij eruit** tijdens werken aan de drone.

---

## Architectuur
```
Gsm-editor ──┐
             ├──► Server (FastAPI + websocket) ──► cflib ──► Crazyflie
Grote scherm ┘          ▲
(Blockly + Three.js)    └── live positie van de drone
```

### Mappen
Monorepo met **npm workspaces**. Wie waar werkt: zie [AGENTS.md](AGENTS.md).
```
/server   Python-server, drone-besturing, noodstop        (Jarne)     :8000
/blocks   Blockly-blokken, missies, sterren               (Frederik)  :5175
/world    3D-wereld, zwerm, simulatie, 1000x test         (Elian)     :5176
/editor   Gsm-editor, haalbaarheidscheck                  (Tibo)      :5174
/screen   Grote scherm: voegt blocks + world samen        (Tibo)      :5173
/shared   Contract in code (commando's, limieten)         (team)
/docs     Pitch-slides
```

### Contract (JSON)
Iedereen werkt met deze formaten. Wijzigingen eerst afspreken in het team.

**Commando's** (blokjes → simulatie + drone)
```json
[{ "cmd": "takeoff" }, { "cmd": "up", "cm": 50 }, { "cmd": "forward", "cm": 50 }, { "cmd": "turn", "deg": 90 }, { "cmd": "land" }]
```

**Level** (editor → wereld)
```json
{ "zone": [300, 300], "items": [
  { "type": "hoop",   "x": 100, "y": 150, "z": 80, "rot": 90 },
  { "type": "coin",   "x": 200, "y": 50,  "z": 60 },
  { "type": "lava",   "x": 150, "y": 100, "w": 50, "h": 50 },
  { "type": "wall",   "x": 50,  "y": 200, "w": 100, "h": 80, "rot": 0 },
  { "type": "finish", "x": 250, "y": 250, "z": 50, "rot": 90, "lift": 0 },
  { "type": "charger", "x": 20, "y": 20 }
],
  "name": "Rond de muur", "info": "Vlieg rond de muur, niet eroverheen.",
  "hint": "Draai eerst naar links.",
  "stars": [{ "rule": "hoops" }, { "rule": "blocks", "max": 8 }]
}
```
Alle afstanden in **cm**, oorsprong (0,0,0) = startplek van de drone.
Bij de finish is `z` de straal van de ring en `lift` de hoogte van de onderkant van de ring boven de grond (zonder `lift`: 0, de ring staat op de grond). `rot` (hoepel en finish) is de vliegrichting in graden, 0 = +x; zonder `rot` staat de finish op 0: je vliegt er langs +x doorheen, de kant waar de drone bij de start naar kijkt.
Bij een muur is `x, y` het linkeruiteinde, `w` de lengte en `h` de hoogte; `rot` is de richting waarin de muur loopt, in graden, 0 = +x (zonder `rot`: 0).
`name`, `info`, `hint` en `stars` zijn optioneel (levels uit de editor): naam, uitleg, tip als het niet lukt en de regels voor ster 2 en 3. Ster 1 = door de finish. Regels: `hoops` (alle hoepels), `coins` (alle munten), `blocks` (maximaal `max` blokjes), `loop` (met een herhaal-blok).
`charger` is de startplek van de drone (zonder `charger`: 20, 20); de drone kijkt daar naar +x.

**Websocket-berichten**
```json
{ "type": "run",      "data": [ /* commando's */ ] }
{ "type": "stop" }
{ "type": "level",    "data": { /* level */ } }
{ "type": "position", "data": { "x": 0, "y": 0, "z": 0 } }
{ "type": "error",    "data": [ "De drone zou 250 cm hoog vliegen, maximum is 150 cm" ] }
{ "type": "fleet",    "data": { "battery": [87, 64, /* % per drone van de zwerm */], "active": [3, 17] } }
```
`error` gaat van de server naar het scherm dat een `run` stuurde: het programma vliegt niet, `data` zegt waarom.
`fleet` gaat van het grote scherm naar de server (enkel voor het dashboard): `battery` = percentage per drone, `active` = nummers van de drones die in het level hangen.

---

## Team 👥
| Wie | Rol | Verantwoordelijk voor | Klaar als... |
|---|---|---|---|
| **Jarne** | 🚁 Drone | Python-server, `cflib`, noodstop, auto-land, live positie, nep-drone voor testen | De drone vliegt een vierkant via de server en landt bij STOP |
| **Frederik** | 🧩 Blokjes | Blockly-blokken, omzetten naar JSON, missies, sterren | Blokjes geven een correcte commandolijst |
| **Elian** | ✨ 3D-wereld | Three.js-scène, zwerm-animatie, `simulate()`, 1000x test, spook-drone | Een level verschijnt als zwerm en een route vliegt erdoor |
| **Tibo** | ✏️ Editor + pitch | Gsm-editor (QR, raster, slepen), haalbaarheidscheck, integratie, README, pitch | Iemand tekent een level en het verschijnt op het scherm |

## Planning ⏱️
| Tijd | Wat |
|---|---|
| 10u00 | Contract afspreken, repo opzetten, Jarne test meteen de drone |
| 10u15 tot 12u30 | Iedereen bouwt zijn deel (met nep-drone) |
| **12u30** | ✅ Checkpoint 1: blokjes → simulatie → echte drone |
| 13u00 tot 15u00 | Zwerm-wereld, editor, 1000x test, live positie |
| **15u00** | ✅ Checkpoint 2: alles samen, wat niet werkt wordt geschrapt |
| 15u00 tot 16u45 | Bugs fixen, pitch oefenen |
| **17u15** | Deadline repo + slides, pitch en live demo |

**Afspraken**
- Elk uur 2 minuten samen: wat werkt, wat blokkeert.
- Push vaak, elk in zijn eigen map.
- Werkt de drone om 12u30 nog niet? Dan helpt iemand Jarne, en leunt de demo meer op de simulatie.

---

## Installatie
**Nodig**: [Python](https://www.python.org/) 3.10+, [Node.js](https://nodejs.org/) 22.22.1+ (of 24) en Git. Een drone heb je niet nodig.

```bash
git clone https://github.com/HofmanFrederik/FutureTechExamen.git
cd FutureTechExamen
npm start
```
`npm start` (Windows, macOS, Linux) installeert de eerste keer wat ontbreekt en start de server met de nep-drone, het grote scherm en de editor. Stoppen met Ctrl+C.

| Wat | Adres |
|---|---|
| Grote scherm | http://localhost:5173 |
| Gsm-editor | http://localhost:5174 (op de gsm: `http://<ip-van-je-laptop>:5174`, of scan de QR-code) |
| Dashboard van de server (status, batterij, testvluchten, noodstop) | http://localhost:8000 |

### Zelf een demo geven
1. Start met `npm start` en open het grote scherm. Linksboven staat **Verbonden · nep-drone**.
2. Kies een missie bovenaan. Een volgende missie gaat pas open als de vorige gelukt is.
3. Sleep of tik blokjes onder het **Start**-blok.
4. Druk **▶ Test**: je ziet de testvlucht in de 3D-wereld en krijgt sterren. Bij een crash wordt het blokje rood.
5. Druk **1000x test** om te zien hoe vaak het lukt met drift.
6. Druk **Vlieg met de drone**. Stoppen kan altijd met **STOP** of de **spatiebalk**.
7. Eigen level: scan de QR-code, bouw een level met minstens een finish en druk **Naar het grote scherm**. Het verschijnt daar als **Uitdaging**. Met **Naam & sterren** kies je een naam, uitleg, tip en de regels voor ster 2 en 3.

### Werkt het niet?
- **Gsm kan de editor niet openen**: zet gsm en laptop op dezelfde wifi en laat Node toe in de firewall. Houdt het wifinetwerk toestellen van elkaar gescheiden, gebruik dan een hotspot.
- **"Geen server"**: kijk of de server nog draait (`npm run server`).
- **Poort al in gebruik**: sluit een eerdere `npm start` af (poorten 8000, 5173 en 5174).

### Apart installeren en ontwikkelen
```bash
npm install    # alle workspaces + husky-hooks

# Server, Windows (PowerShell)
python -m venv server/.venv
server.venvScriptspip install -r server/requirements.txt -r server/requirements-dev.txt

# Server, macOS en Linux
python3 -m venv server/.venv
server/.venv/bin/pip install -r server/requirements.txt -r server/requirements-dev.txt
```

| Commando | Wat |
|---|---|
| `npm run dev:all` | Server + grote scherm + gsm-editor |
| `npm run dev` | Alleen grote scherm + editor (server apart) |
| `npm run server` | Alleen de Python-server (:8000) |
| `npm run dev:blocks` | Blokjes los ontwikkelen (:5175) |
| `npm run dev:world` | 3D-wereld los ontwikkelen (:5176) |
| `npm run lint` / `npm run lint:py` | Lint JavaScript / Python |
| `npm run format` | Code formatteren met Prettier |

`/ws` en `/api` worden via Vite naar de server doorgestuurd. Een package toevoegen aan je eigen deel: `npm install <package> -w blocks` (vanuit de root).

### Met een echte drone
Nodig: Crazyflie 2.1, Crazyradio en een Flow deck voor de positie. Zet de drone op de startplek van het level, met de voorkant zoals op de kaart.
```powershell
$env:DRONE = "real"                           # macOS en Linux: export DRONE=real
$env:RADIO_URI = "radio://0/80/2M/E7E7E7E7E7" # alleen als jouw drone een ander adres heeft
npm run server
```
Het grote scherm en de editor start je apart met `npm run dev`.

## Wat werkt en wat niet
**Werkt**
- Level bouwen op de gsm (3D en bovenaanzicht, voorbeelden, haalbaarheidscheck) en versturen naar het grote scherm.
- 9 missies met sterren, een eigen level als Uitdaging en vrij spel.
- Blokjes voor opstijgen, landen, bewegen, draaien en herhalen, met de Python-code ernaast.
- Zwerm van 1000 virtuele drones, testvlucht, 1000x test en spook-drone.
- Vlucht met de nep-drone, live positie, batterij, noodstop en dashboard.

**Beperkingen**
- De demo gebruikt geen echte drone en de echte drones die het level vormen zijn gesimuleerd.
- De vliegzone in de editor is vast 3 x 3 m.
- Het batterijmodel is vereenvoudigd.
- De voortgang van de missies wordt per browser bewaard. De server onthoudt alleen het laatste level, tot hij herstart.
- Er is geen login: iedereen op hetzelfde netwerk kan de app en de server bereiken. Gebruik een netwerk dat je vertrouwt.

**Nog niet gebouwd**
- Variabelen-blok.
- Een route tekenen waarbij de editor zelf hoepels plaatst.

## Tech stack
Blockly · Three.js · FastAPI · WebSockets · cflib (Bitcraze)

---
*Gebouwd met vibecoding (Claude) tijdens de MCT Future Technologies hackathon 2026.*
