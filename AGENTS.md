# AGENTS.md: richtlijnen voor het team en AI-agents

Dit bestand geldt voor **iedereen** die in deze repo werkt: teamleden én AI-agents (Claude, Copilot, Cursor …).
Lees eerst de [README](README.md): daar staan het project, het JSON-contract en de taakverdeling.

**Project**: Drone Academy. Kinderen programmeren met blokjes een echte Crazyflie door een 3D-wereld uit 1000 virtuele drones.
**Deadline**: einde coderen 16u45, repo en slides binnen om 17u15.

---

## 🚫 Harde regels

1. **Nooit werken op `main` of `dev`.** Maak altijd een eigen branch (zie hieronder). Husky blokkeert commits op `main` en `dev`.
2. **AI-agents committen en pushen nooit zonder het eerst te vragen** aan de persoon met wie ze werken. Ook geen `git push --force`, `git reset --hard` of branches verwijderen zonder toestemming.
3. **Nooit iets mergen in `main`.** `main` is enkel voor de eindversie, gemerged door het team samen vóór 17u15.
4. **Het JSON-contract in de README wijzig je niet alleen.** Eerst afspreken met het team, dan pas aanpassen (README én code).
5. **Blijf in je eigen map.** Moet je iets in de map van iemand anders aanpassen, vraag het eerst aan die persoon.
6. **Veiligheid gaat voor alles.** Geen enkel script stuurt de echte drone zonder:
   - noodstop met de **spatiebalk** en de STOP-knop,
   - automatisch landen bij verbindingsverlies,
   - controle dat elk commando binnen de vliegzone en **onder 1,5 m** blijft.
7. **Geen geheimen in de repo**: geen API-keys, tokens of `.env`-bestanden.
8. **Geen militaire toepassingen** (hackathonregel).

---

## 🌿 Branches

```
main   ← eindversie (alleen samen mergen vóór 17u15)
 └─ dev   ← werkende integratie, hier gaan pull requests naartoe
     ├─ feat/blocks-missies
     ├─ feat/server-noodstop
     ├─ fix/world-hoepel-rotatie
     └─ chore/...
```

- Start altijd van een verse `dev`:
  ```bash
  git switch dev
  git pull
  git switch -c feat/<map>-<korte-beschrijving>
  ```
- Prefixen: `feat/` (nieuwe functie), `fix/` (bug), `chore/` (setup, config), `docs/` (documentatie).
- Klaar? Open een **pull request naar `dev`** en link het issue (`Closes #12`). Laat één teamlid kort kijken als het kan.
- Kleine branches, vaak mergen. Een branch die langer dan ±1,5 uur openstaat, is te groot.

## ✍️ Commits

Gebruik [Conventional Commits](https://www.conventionalcommits.org/), in het Nederlands of Engels:

```
feat(blocks): herhaal-blok toegevoegd
fix(server): drone landt nu ook bij timeout
chore: eslint en husky ingesteld
docs: installatie aangevuld in README
```

Scope = de map: `server`, `blocks`, `world`, `editor`, `screen`, `shared`, `docs`.

## 🗂️ Wie werkt waar

De repo is een **monorepo met npm workspaces**. Elke map heeft één eigenaar. Je werkt **alleen in je eigen map(pen)**.

| Map       | Eigenaar | Workspace               | Poort | Inhoud                                                                     |
| --------- | -------- | ----------------------- | ----- | -------------------------------------------------------------------------- |
| `server/` | Jarne    | _(Python, geen npm)_    | 8000  | FastAPI + websocket, `cflib`, noodstop, auto-land, live positie, nep-drone |
| `blocks/` | Frederik | `@drone-academy/blocks` | 5175  | Blockly-blokken, omzetten naar commando-JSON, missies, sterren             |
| `world/`  | Elian    | `@drone-academy/world`  | 5176  | Three.js-scène, zwerm, `simulate()`, 1000x test, spook-drone               |
| `editor/` | Tibo     | `@drone-academy/editor` | 5174  | Gsm-editor, QR-code, haalbaarheidscheck                                    |
| `screen/` | Tibo     | `@drone-academy/screen` | 5173  | Grote scherm: voegt `blocks` en `world` samen, praat met de server         |
| `docs/`   | Tibo     | —                       | —     | Pitch-slides, extra documentatie                                           |
| `shared/` | **Team** | `@drone-academy/shared` | —     | JSON-contract in code: commando's, limieten, berichttypes                  |

### Per persoon

- **Jarne**: alleen `server/`. Nieuwe Python-packages in `server/requirements.txt`. Contractwijzigingen ook in `server/contract.py`.
- **Frederik**: alleen `blocks/`. De publieke functies staan in `blocks/src/index.js` (`createWorkspace`, `toCommands`). Werk los via `npm run dev:blocks`.
- **Elian**: alleen `world/`. De publieke functies staan in `world/src/index.js` (`createWorld`, `loadLevel`, `simulate`, `setDronePosition`). Werk los via `npm run dev:world`.
- **Tibo**: `editor/`, `screen/` en `docs/`. Tibo doet de integratie: hij roept de functies van `blocks` en `world` aan in `screen/`, maar past hun interne code niet aan.

### Gedeelde bestanden: eerst melden in de groep

Deze bestanden zijn van iedereen. Wijzig ze alleen na afspraak, in een aparte kleine PR:

- `shared/` en `server/contract.py` (het contract, altijd allebei samen aanpassen)
- `README.md` (de sectie van je eigen map mag je zelf aanvullen)
- `AGENTS.md`, `package.json` in de root, `package-lock.json`
- Config: `eslint.config.js`, `.prettierrc.json`, `ruff.toml`, `commitlint.config.js`, `vite.shared.js`, `.husky/`, `scripts/`

### Afspraken tussen de mappen

- Mappen praten met elkaar **alleen via de publieke functies** in `src/index.js` (bv. `import { simulate } from '@drone-academy/world'`), nooit via `../andere-map/src/...`.
- Verander je de naam of parameters van een publieke functie? Zeg het eerst aan de persoon die ze gebruikt (meestal Tibo in `screen/`).
- Frontend praat met de server **alleen via de websocket `/ws`** met de berichten uit het contract.

### Dependencies

- Een npm-package toevoegen doe je **in je eigen workspace**, vanuit de root:
  ```bash
  npm install <package> -w blocks
  ```
  Nooit `npm install` binnen een submap draaien: er is maar **één** `package-lock.json`, in de root.
- Tools voor iedereen (lint, vite …) staan in de root `devDependencies`, die voeg je alleen na afspraak toe.
- Python: `server/.venv` gebruiken, packages in `server/requirements.txt`.

## 📋 Issues

- Alle taken staan als **GitHub issue**. Neem een issue voor je begint en zet jezelf als assignee.
- Labels: map (`server`, `blocks`, `world`, `editor`, `screen`, `docs`) en prioriteit:
  - `prio: moet`: nodig voor een werkende demo, eerst doen.
  - `prio: leuk`: pas als alle `moet`-issues van je map klaar zijn.
  - `prio: extra`: alleen als er tijd over is.
- Milestones: **Checkpoint 1 (12u30)**, **Checkpoint 2 (15u00)**, **Deadline (17u15)**.
- Werkt iets niet en blokkeert het je? Label `blokkeert` en zeg het meteen in de groep.

## 🧹 Codekwaliteit

- **JavaScript**: ESLint + Prettier. Draai `npm run lint` en `npm run format`.
- **Python**: [Ruff](https://docs.astral.sh/ruff/) (`pip install -r server/requirements-dev.txt`). Draai `npm run lint:py`.
- **Husky** draait automatisch bij elke commit:
  - blokkeert commits op `main` en `dev`,
  - lint en formatteert de gewijzigde bestanden (lint-staged).
- Hook omzeilen met `--no-verify` doe je **niet**, tenzij het team het afspreekt.
- Afstanden altijd in **cm**, oorsprong (0,0,0) = startplek van de drone (zoals in het contract).
- Liever eenvoudig en werkend dan slim en half af. Geen nieuwe libraries zonder het te melden.

## 🤖 Extra regels voor AI-agents

- Lees de README en dit bestand voor je iets aanpast.
- Werk alleen in de map en het issue waar je mee gevraagd bent. Vraag eerst voor je iets aanpast in een map van iemand anders of in een gedeeld bestand (zie "Wie werkt waar").
- Installeer packages altijd vanuit de root met `-w <map>`, nooit in een submap.
- Controleer eerst de huidige branch; sta je op `main` of `dev`, maak dan een nieuwe branch volgens de regels hierboven.
- **Vraag altijd toestemming voor** commit, push, pull request openen, issues aanmaken of sluiten, en dependencies toevoegen.
- Draai `npm run lint` (en `npm run lint:py` bij Python) voor je zegt dat iets klaar is.
- Code die de echte drone aanstuurt: altijd de veiligheidsregels hierboven respecteren en eerst testen met de nep-drone.
- Verzin geen API's van `cflib`, Blockly of Three.js: kijk het na in de documentatie.
- Hou antwoorden en code kort en begrijpelijk: het team moet het om 17u15 kunnen uitleggen in de pitch.
