# Dullsville — Prologue

A 2D pixel-art detective adventure for the browser, built with **Phaser 4** (an original Floats title).
This repository holds the prologue, built milestone by milestone from the *Dullsville Prologue Development Brief*.

## Running the game

Browsers won't load the game straight from a file (`file://`), so it needs a small local web server.

```bash
npm start            # then open http://localhost:8080/
```

`npm start` uses a tiny server in `tools/serve.mjs` that needs nothing installed apart from Node.js.
Any static server works too, for example the **Live Server** extension in VS Code.
There is no build step: Phaser 4.2.1 is stored in `lib/` and loaded through an import map in `index.html`.

## Updates on GitHub Pages

GitHub Pages tells browsers they may keep files for 10 minutes, so right after a merge people could still get
the old game. `sw.js` (a service worker, installed by `src/main.js`) fixes that: from the second visit on, the
browser checks for a newer copy of every file each time the game loads. The **build label** in the top-right
corner of the main menu (`BUILD_LABEL` in `src/config.js`) shows which version loaded. The very first visit after
this was added can still be up to 10 minutes old, once.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Walk (4 directions) |
| E / Space | Examine or talk (when the **E** prompt shows); next line of dialogue |
| Enter / E / Space, or click | Choose a menu item |
| Esc / P | Pause menu (resume, settings, quit to the main menu) |
| N / Tab | Open or close the notebook |
| M | Open or close the town map (chapter 1, once Todd has it) |
| ` (backquote) or F2 | Debug overlay |
| F9 | PULSE inspector (see "PULSE testing ground") |

### Phones and tablets

The game runs on touch screens too. Hold the phone **sideways** (a "rotate your phone" message shows in
portrait). On a touch device the game shows:
- a **joystick**: put your thumb anywhere on the left part of the screen and drag
- an **E button** (bottom right): examine, talk and move the dialogue on. It lights up when something is in reach
- a **II button** (top right): pause (for now, back to the main menu)
- a **notebook button** (next to pause): open the notebook
- a **map button** (next to the notebook, once Todd has the town map): open the town map

Tapping the dialogue box also moves it on. The page blocks pinch-zoom and scrolling so the game behaves
like an app.

**Install it like an app** for true fullscreen with no browser bars (and an icon on the home screen):
- Android / Chrome / Edge: on your first tap (or click, or key press) Chrome shows its own **Install app** popup.
  Say no and it won't ask again for 3 days; you can still install from Chrome's menu (**Add to Home screen**
  or **Install app**). Chrome only offers this on the real site (https), and not once it's installed.
- iPhone / iPad: in Safari tap **Share**, then **Add to Home Screen**. The main menu shows this hint on iPhones.

The app name and icons are in `manifest.webmanifest` and `assets/icons/` (made by `npm run assets`,
see `tools/art/branding.mjs`).

To try it on your own phone, run `npm start` on your computer and open
`http://<your computer's IP>:8080/` on the phone (same Wi-Fi), or use the GitHub Pages address once deployed.

## Dialogue

All lines live in **`src/data/dialogue.json`**, by id. An entry looks like:

```json
"manager_back_to_work": {
  "speaker": "manager", "portrait": "manager_annoyed",
  "lines": [
    "Hey, you planning on working today or what?",
    { "speaker": "protagonist", "portrait": "protagonist_neutral", "text": "On it." }
  ]
}
```

- `speaker` is a key in `src/data/speakers.js` (name + name colour)
- `"type": "thought"` shows the line as **inner monologue**: dotted bluish box, no name tab, pale green text
- `{protagonistName}`, `{storeName}` etc. are filled in from `storyConfig.js`
- `"interrupt": true` on a line makes it cut itself off when it finishes typing (no arrow, no key press):
  the next line or the end of the conversation follows at once. Used for Todd's last word in the dream.
- In Tiled, an object in the `interactables` layer with a `dialogue` property plays that entry when examined.
  Optional properties: `showIf` / `hideIf` (a story flag), `setFlag` (set after reading), `promptY`

Story flags (`src/systems/GameState.js`) are listed in `STORY_FLAGS`; the debug overlay can switch them.

## Debug mode

On `localhost`, or on any address ending in `?debug`, press **`** or **F2** to open the debug overlay. It shows:
- FPS, running scenes and the player's position
- every story flag (click one to switch it on or off)
- a checkbox that draws collision boxes (physics bodies in pink, solid tiles in red)
- buttons that jump straight to any scene

## Project layout

```
index.html               page + import map
lib/                     Phaser 4 (MIT licence, see lib/PHASER-LICENSE.md)
src/main.js              Phaser game config and scene list
src/config.js            resolution, speeds, fade times, debug switch
src/scenes/              one file per scene
src/objects/             Player, NPC
src/systems/             game state, controls (keyboard + touch), interaction, settings, sound, transitions, Tiled loader, debug overlay
src/data/                story placeholders, palette, asset lists, dialogue, speakers
src/ui/                  dialogue box, text and screen helpers
assets/                  sprites, tilesets, maps (Tiled JSON), fonts, palette, audio
tools/                   dev-only scripts: placeholder art generator, local server
```

## Studio splash and title screen

Before the main menu, a short splash shows the studio logo (`assets/ui/studio_logo.png`) and name
(`STUDIO_NAME` in `src/config.js`, **[TBD]**: change it to your studio's name). Any key or tap skips it.

The main menu sits over the city at night. Sometimes a figure in a coat stands under one of the
streetlights; move the mouse (or tap) near him and the light flickers... and he's gone. He comes back later.

## Story placeholders

Everything still marked **[TBD]** in the brief (protagonist's name, trainee's initials, manager's name,
city and store name) is in **`src/data/storyConfig.js`**. Dialogue will write them as `{storeName}` and so on,
so changing a value there changes it everywhere.

## Placeholder art

All art is still placeholder (final art is milestone 14), but it is real pixel art with shading,
generated by a script so it can be changed or swapped quickly:

```bash
npm run assets       # rewrites the PNGs, font, tileset, props and store map in /assets
```

The drawing code is in `tools/art/`.

- **Characters** (`assets/sprites/*.png`, from `tools/art/characters.mjs`): drawn from hand-made pixel
  templates, coloured per character. Frames are 16×32. Columns: idle, walk 1–4, interact.
  Rows: down, left, right, up. Final art must keep this layout so it can be dropped in with no code changes.
- **Tiles** (`assets/tilesets/placeholder-tiles.png`): 16×16 floors and walls. A tile is solid when
  its `collides` property is true. Only add new tiles at the end of the list.
- **Props** (`assets/props/*.png`, from `tools/art/props.mjs`): shelves, fridges, counter, posters and so on.
  They are separate images sorted by their bottom edge, so characters can walk behind them.
  `assets/props/props.json` lists each prop's size, its solid footprint (`base`) and whether it hangs on the wall.
- **Font** (`assets/fonts/pixelfont.*`): a self-made 5×7 pixel font (BMFont format), so there are no licence questions.
- **Palette**: [CC-29 by Alpha6](https://lospec.com/palette-list/cc-29), 29 muted colours, in
  `src/data/palette.js` and `assets/palette/` (`.gpl` for Aseprite/LibreSprite/Krita, `.hex` for Piskel).

Once a file has been replaced with real art, remove it from `tools/make-placeholder-assets.mjs` so it isn't overwritten.

**About free asset packs:** I checked the main CC0 (public domain) sources, Kenney and OpenGameArt.
Their modern-city sets are drawn as bird's-eye maps with 16×16 characters, the store and interior sets
use share-alike licences, and mixing packs would break the single consistent style the brief asks for.
That's why the art is generated here for now.

## The store (scene 1)

Choose **New game (store)** on the main menu. What happens:
1. Fade in behind the counter, opening thought, then "WASD / Arrow keys to move."
2. A customer comes in (door chime) and waits at the counter: "Press E to interact."
   Serve her from behind the counter or by talking to her; the register rings.
3. The manager comes out of the back room and sends you to face the shelves in aisle 2.
4. Tidy the three messy spots on the aisle 2 shelves. Two other customers browse and can be talked to.
5. The mysterious man comes in, swaps a cereal box and leaves; check the cameras in the back room.
   The way out of the back room is lit, with a green EXIT sign; once the footage is marked, a
   "Back to the store" marker points at it (it can be turned off: Settings > Marker).
6. Take the swapped box. Then it's **closing time**: the manager leaves a to-do list, shown under the
   objective (jobs still to do, and a count). In any order: serve a last-minute customer, count the till,
   fetch the mop and mop up a spill by the fridges, pull down the blinds, switch off the coffee machine.
   Lights go last (the switch right of the staff door); the shop goes dark and you're sent home.
   Each job saves the game.

The script is in `src/scenes/StoreScene.js`; each step sets a story flag (`customerServed`, `metManager`,
`tutorialDone`, `shelvesFaced`, and for closing up `closingStarted`, `lastCustomerServed`, `tillCounted`,
`spillMopped`, `blindsDown`, `coffeeOff`, `lightsOff`). A checklist objective is written in `objectives.json` as
`{ text, checklist: [{ flag, text }] }`. Walking routes are polylines in the map's `npc_paths` layer, and the messy
spots are points in `spawn_points`. Objective texts live in `src/data/objectives.json` (shown on screen from
milestone 12). The door is locked until the shift ends (milestone 7).

## Saving

The game saves itself at story checkpoints (after the manager talks to you, after the footage is marked,
on arriving home, at the title, and in chapter 1 at the start of the train ride, on waking before the station and on arriving, through sequence 2 in town, at the motel, in Room 3 and after every stop of the tour, and through sequence 3 at the police station, after the note and in Room 3); a small **Saved** sign shows in the corner. **Continue** on the main
menu picks up from the last save. Saves live in the browser (`localStorage`, key `dullsville.save`), so they
stay on that device and browser. Settings (volume, text speed, objective, marker, fullscreen) are saved separately,
so they survive starting a new game. The Detective Standing (sequence 3) is part of the save; older saves
load with a fresh one. `src/systems/SaveGame.js` has a version number and an `upgradeSave` hook
for when later chapters change what a save holds.

## Music and sound

Every sound in the game is made from scratch by code: no samples, nothing downloaded, so there are no licences
to worry about. `tools/audio/` is a small synthesizer (oscillators, filters, reverb, drum and instrument voices)
that writes each track and effect as `.ogg` and `.mp3` into `assets/audio/` (the browser picks whichever it can play).

```bash
npm run audio                 # everything (needs ffmpeg installed)
npm run audio -- mus_intro    # just one sound
```

To use real recordings instead, drop files with the same names into `assets/audio/` (both `.ogg` and `.mp3`)
and adjust their volume in `assets/audio/audio.json`. Music follows the **Music** volume, everything else
the **Sounds** volume. Music and ambience load when first needed, so the game starts quickly.

| Track | Where |
| --- | --- |
| `mus_menu` | Main menu: slow rainy-night keys |
| `mus_store_radio` | The store's ceiling speaker (a bossa tune, filtered) |
| `mus_street` | The night street: walking bass and brushes |
| `mus_apartment` | Home: felt piano |
| `mus_title` | The title sting (the logo lands on its big hit) |
| `mus_intro` | The Dullsville intro: a lo-fi hip-hop beat with a horn hook, a drop, a breakdown and a tape stop |
| `mus_train` | Chapter 1, the train: slow Rhodes over brushes; the melody never quite resolves |
| `mus_dream` | Chapter 1, the dream: beatless pads and bells, slightly warped |

## The Dullsville intro

After the title, the camera flies over the town of Dullsville (`assets/maps/town.json`, 128 x 96 tiles:
farms, the railway and station, the square with its clock tower, houses, the church, the park, the river,
the motel and the road out of town) while short title cards appear in time with the music. The cards and
their timing are in `src/data/intro.json` (in bars of the music) and can be reworded freely. The camera
shots are points named `shot_<name>_a` / `_b` in the map, set in `tools/art/townMap.mjs`.
Press any key (or tap) twice to skip it.

## Chapter 1, sequence 1: The Train

The intro's end card ("CHAPTER ONE / The Train") now leads straight into chapter 1. Sequence 1 is a cutscene
where the player takes over whenever Todd has to walk somewhere, in four scenes under `src/scenes/chapter1/`:

| Scene | What happens |
| --- | --- |
| `TrainExteriorScene` `opening` | The train crosses the fields on the town map (checkpoint) |
| `TrainInteriorScene` `ride` | Todd in his seat by the window, three thoughts; the camera drifts to the window |
| `FlashbackScene` | The night before, in the prologue's apartment (faded colours): two thoughts, then **you walk him to bed** (E at the bed): lamp off, sleep |
| `DreamScene` | A blurred, warped dream; the woman is a silhouette with no name; Todd's answer is cut off on "D" |
| `TrainInteriorScene` `arriving` | Awake. "Dullsville station", the train brakes until the station sign stops in his window, he stands, **you walk him to the door** (E) (checkpoint) |
| `TrainExteriorScene` `arrival` | He steps onto the platform: "What am I doing here?" The train leaves. **You walk him to the town map on a bench** (checkpoint `platform`) and pick it up: the paper map opens, "I need to go to a motel.", the motel is circled. Folding the map away ends the sequence and carries straight on into sequence 2, from where he stands |

- Shared cutscene helpers live in `src/systems/Cinematic.js` (waits, tweens, dialogue, fades, the letterbox
  bars, which UIScene draws, and the camera looks for memories and dreams). Every chapter 1 scene uses them.
  `cine.playable(todd)` / `cine.giveControl(objective)` / `cine.takeControl()` hand Todd to the player and back,
  with the usual controls, E prompts (InteractionSystem), objective, pause and notebook.
- **The town map** (`TownMapScene`): a folded paper map of Dullsville, drawn from the town map itself by
  `tools/art/townPaperMap.mjs` (`assets/ui/town_map_paper.png`). The place names are written on by the game
  (`src/data/townMap.js`, placed at the `place_*` points in `town.json`). It shows **you are here** and circles
  where the current objective sends him. Once he has it (flag `hasTownMap`), **M** opens it anywhere in town
  (on phones, the map button next to the notebook): use `openTownMap()` from `src/systems/TownMap.js`.
- New story flags: `chapter1Started`, `arrivedDullsville`, `hasTownMap`. Older saves simply have them switched off.
- Older saves made at the old end of sequence 1 (`TrainExteriorScene` / `arrived`) continue into sequence 2.
- `storyConfig.protagonistName` is now **Todd**, so his name tab in the prologue reads Todd too.
- New art (all generated): Todd in his navy coat (`player_coat`, the coat from the apartment's coat rack)
  and its portraits; seated sprite sheets (`*_seated.png`, 2 frames: facing ahead, looking out of the window);
  the dream woman (always drawn as a silhouette); the carriage, its door and the views through the windows
  (`tools/art/train.mjs`); the bed with Todd asleep; the folded map on the bench and the paper town map. New sounds: `amb_train`, `pa_chime`, `train_brake`, `train_door`.
- The debug overlay (` or F2) can jump to each chapter 1 scene.

## Chapter 1, sequence 2: The Motel

The end card now comes at the end of this sequence (`src/ui/EndCard.js`, shared by every sequence).

| Scene | What happens |
| --- | --- |
| `TownScene` | **You walk Todd through Dullsville** to the motel (M: the map). On Station Road a police officer passes him, stops, turns for another look ("?"), recognises him ("!"), starts towards him, and is stopped by an old lady for a chat, all to the side while you keep walking (checkpoint) |
| `MotelScene` | The office. The receptionist is losing a fight in **Repercussion** on her phone (shown beside the desk); fully booked, one room with no electricity, the engineer isn't coming. She opens the electrical room (checkpoint) |
| `BreakerPanelScene` | The puzzle: on the breaker panel ROOM 3 is off; flipping it sparks and trips it again. The fault is a loose wire in Room 3's junction box; the screwdriver is in the toolbox on the workbench. Fix the wire, flip ROOM 3: power (checkpoint). The objective's checklist tracks it |
| `MotelScene` | Back at the desk: "Oh! It actually worked." The room is free; the key (checkpoint). Room 3's door in town now opens |
| `MotelRoomScene` | Room 3: look around (bed, window, TV, bathroom, phone; checkpoint). After three, a knock: **you answer the door**. The officer: "Mr... Todd?", a huge fan of his detective career |
| `MotelRoomScene` `morning` | "The next morning": another knock. The officer offers a tour of town; Todd says no, then gives in (checkpoint) |
| `TownScene` `tour` | **A walk around town: you follow the officer.** He walks to a stop (the park, the bandstand, the town hall, the diner), stops and waits with a **!** over him, and only talks when you walk up and press E. Then on to the next stop (checkpoint after each). He never gets far ahead: if you fall behind he stops, turns and waits ("This way!"). Off-screen, an arrow at the edge of the screen points at him; on the paper map (M) he has a blue pin and a line in the key. The last stop, the sheriff's office: his successes, then his last case (the wrong man convicted; the evidence that would have cleared him turned up too late). Todd goes quiet. "I still think you have so many wins so one loss doesn't matter". No answer. "I have to go back, I have work to do." He goes inside |
| `TownScene` | "Return to the motel." Reaching the motel forecourt ends the sequence: "CHAPTER ONE / The Motel / Sequence complete", and any key carries on into sequence 3 (checkpoint) |

- Speech bubbles over heads (`?`, `!`, `...`): `showBubble()` in `src/ui/Bubble.js`.
- New story flags: `officerNoticedTodd`, `metReceptionist`, `panelFound`, `faultFound`, `hasScrewdriver`,
  `wireFixed`, `powerRestored`, `hasRoomKey`, `officerVisited`. Every motel scene sets itself up from them.
- `storyConfig.officerName` (**Hayes**) names the officer. `storyConfig.js` also notes the backstory of Todd's last case.
- New art (all generated): the police officer and the receptionist (sprites and portraits), Todd's
  `shocked` and `confused` faces, the motel office in town, the reception, the electrical room, Room 3
  and the phone game screens (`tools/art/motel.mjs`, maps in `tools/art/motelMap.mjs`). New sounds:
  `amb_town`, `amb_motel`, `knock`, `breaker`, `spark`, `phone_bleeps`, `phone_lose`, `key_jingle`,
  `typing`, `screwdriver`.

- The officer's routes between stops are worked out in the game (`src/systems/PathFinder.js`) from the same
  solid things that stop Todd, preferring long straight lines and the open street over the backs of buildings.
  If he ever stops moving with nothing in his way, he works out his route again from where he stands and
  walks on, so he can't get stuck (he never jumps ahead).
- Characters walk everywhere: when a cutscene needs Todd to take a step or two on his own (e.g. up to the
  door he's answering), `cine.stepPlayerTo(x, y)` in `src/systems/Cinematic.js` walks him there.

## Chapter 1, sequence 3: The First Lead

| Scene | What happens |
| --- | --- |
| `TownScene` `seq3_start` | "The next day": out of Room 3. Objective: the police station (the sheriff's office; circled on the map) (checkpoint) |
| `PoliceStationScene` | Inside: walk up to the counter and talk to the desk sergeant. JR was declared dead, the case is closed, there is nothing new. Officer Hayes is at his desk. Todd isn't satisfied (checkpoints) |
| `TownScene` `from_police` | Outside, a dark car drives up Main Street and a man he doesn't know gets out. He talks like someone out of the Middle Ages ("Hark! Thou art the one who goeth about asking after JR..."): if Todd wants answers about JR he'll have to seek them elsewhere. He hands over a note (the riddle), gets back in his car and drives off up Main Street. Todd: no name, face hidden... "Return to the motel." (checkpoint) |
| `MotelRoomScene` | Back in Room 3, the **Detective Standing** is introduced (it is in the pause menu from now on). The note lies on the bed: E opens the riddle screen (`RiddleScene`). Solving it ends the sequence: "CHAPTER ONE / The First Lead" (checkpoint) |

### Detective Standing

Not experience points: Todd starts at the top, **HOLMES**, and the player tries to keep it. Five ranks, best
first: **HOLMES**, **INSPECTOR**, **DETECTIVE**, **GUMSHOE**, **AVERAGE** (`RANKS` in
`src/data/detectiveStanding.js`).

- A score from 0 to 100 (a new game starts at 90). Each rank starts at a score (`min`).
- Events change it (`STANDING_EVENTS`): solving a riddle (more if certain than on a hunch), finding a
  relevant clue, reading evidence correctly, connecting evidence, a supported deduction (all up); a possibility
  checked that went nowhere (a little down), an unsupported conclusion, being certain and wrong, ignoring
  important evidence (more down). Nothing rewards just looking at everything.
- Higher ranks get more help (`assistance` 4 at HOLMES down to 0 at AVERAGE: stronger riddle hints, a
  "Narrow it down" option, more detailed dialogue through `DetectiveStanding.pick()`), so mistakes cost more
  there (`penaltyScale`) and gains count for less (`rewardScale`). Each hint taken on a puzzle makes a later
  mistake on that same puzzle cost more. The story never locks anything behind a rank.
- Points go up and down continuously; enough lost and the rank drops, enough won and it rises. The one
  exception is the stranger's riddle, which only introduces the system: its answers still win or lose
  points, but never below the current rank (`keepRank` in `src/data/riddle.js`, passed to `record()`).
- Code: `DetectiveStanding.record(event, { puzzle, keepRank })`, `useHint(puzzle)`, `rank()`, `assistance()` in
  `src/systems/DetectiveStanding.js`. It lives in `gameState.standing` (`{ score, history, hints }`), saved with
  everything else. A small message shows whenever it rises or falls, and when the rank changes.
- The profile (`StandingScene`): the five ranks with the current one marked, a bar, what the rank means and
  the last few changes. Pause menu → **Detective Standing**.

### The stranger's riddle

Everything about it is in `src/data/riddle.js`: `text` (the note), `answer` (the id of the place it points
to, from `places`), `hints` (one per assistance level), and the list for "Narrow it down". After changing the
riddle, also rewrite Todd's thought once he has it (`ch1_riddle_solved` in `src/data/dialogue.json`).
The riddle is the creator's:

> Tis true I have both face and hands, / And move before your eyes, / Yet when I go, my body stands, / And when I stand, I lie.

The answer is a clock: the clock tower in the square.

On the riddle screen: **Think it over** (a hint), **Narrow it down** (higher ranks), **It points to...** (choose
a place, then "That's it. I'm sure." or "Worth a look. A hunch."), **Put it down**. Wrong answers never block
anything; a wrong hunch costs very little, a wrong certainty costs more.

- New story flags: `tourOffered`, `tourStop1`-`tourStop4`, `tourDone`, `sequence2Complete`, `seq3Started`,
  `askedPoliceAboutJR`, `metStranger`, `hasStrangerNote`, `standingIntroduced`, `riddleSolved`.
- New art (generated): the desk sergeant and the man outside the station (sprites and portraits), the police
  station (`tools/art/police.mjs`, map `tools/art/policeMap.mjs`), the man's car seen from behind.

## PULSE testing ground

This version of Dullsville is also where [PULSE](https://github.com/gh0stfish/PULSE)
gets tested in a real game. PULSE is the NPC brain library: it decides how
each NPC feels about Todd, what they remember, what they believe and say, and
whom they tell. The game reports what happened and shows what PULSE decided.

- **The library** is copied into `lib/pulse/` (`lib/pulse/VERSION.txt` says
  which PULSE commit). To update it to the latest PULSE on GitHub, run
  `npm run pulse`; to copy it from a local checkout, run `npm run pulse -- ../PULSE`.
  The import map in `index.html` maps `pulse` to it.
- **The game clock** (`src/systems/GameClock.js`): PULSE runs on game hours.
  One game day lasts 45 real minutes, and the clock only runs while you're
  playing. The story's overnight jumps move it on. PULSE ticks once a game hour.
- **The NPCs** (`src/data/pulseWorld.js`): Officer Hayes, the receptionist and
  the sergeant, each with a PULSE personality preset, plus how they know each
  other, Dullsville's world card and its own actions. All of PULSE's state
  is saved with the game.
- **Story moments feed PULSE**: getting the motel power back on (the
  receptionist sees it), asking about JR's case (the sergeant and Hayes
  hear), not answering Hayes at the end of the tour, and the tour itself.
- **The sandbox** opens after the riddle. Once the end card has shown,
  Dullsville is open to walk around, with every door working. Eight townsfolk
  wander the streets, each with a random PULSE personality rolled the first
  time the sandbox opens and kept in the save (`src/data/townsfolk.js`). Each
  knows a couple of the others, so gossip can spread. Townsfolk standing
  nearby see whether Todd is nice to someone or teases them. In the sandbox,
  Hayes, the sergeant and the receptionist talk through PULSE too.
- **Talking** (walk up to someone and press E): quick interactions (hello,
  a compliment, teasing...) and *Talk about...*, PULSE's conversations with
  answers to choose from.
- **The PULSE inspector** (F9, or Pause -> PULSE inspector): for each NPC,
  their personality, opinion of Todd, mood, beliefs, intentions, memories and
  the latest PULSE log. Left/Right picks an NPC, Up/Down scrolls.

PULSE's lines can contain emoji and curly quotes, which the pixel font can't
draw. They are swapped for plain characters or dropped, and the inspector's
log notes when that happens.

## Maps (Tiled)

Maps live in `assets/maps/` as Tiled JSON with the tilesets embedded (Phaser can't read separate `.tsx` files).
Layer names: tile layers `ground`, `walls`, `decor`; object layers `props`, `collisions`, `interactables`,
`npc_paths`, `spawn_points` (the player appears at the point named `player_start`).
Props are Tiled "tile objects", so Tiled shows the real pictures and you can drag them around.

`assets/maps/store.json` is a draft of the convenience store. The test room uses it for now, and milestone 5
adds the tutorial, customers and manager.

## Milestones

- [x] 1. Project structure, Phaser config, scene list, debug mode
- [x] 2. Placeholder art (upgraded: shaded characters, stocked store, muted palette)
- [x] 3. Player movement, collisions and camera in a test room
- [x] 4. Interaction system, dialogue box, inner monologue style, story flags (+ mobile/touch support)
- [x] 5. Store map (Tiled) with tutorial, customers and manager
- [x] 6. The mysterious man (loop, box swap, recorded for the footage)
- [x] 7. CCTV back room and footage viewer (three cameras, scrub, mark the swap)
- [x] 8. Night street: lit shop fronts, pedestrians, passing cars, the figure at the far end
- [x] 9. Apartment: arrival cutscene, six storytelling objects, notebook screen (N / Tab, or the notebook button on phones)
- [x] 10. The box at home: close-up, the ticket, the initials card, the flashback, the title reveal
- [x] 11. Main menu, pause menu, settings, saving and Continue
- [x] Extra: music and sound effects for every scene; the town of Dullsville and its intro
- [x] Chapter 1, sequence 1: The Train
- [x] Chapter 1, sequence 2: The Motel (with its ending, A Walk Around Town)
- [x] Chapter 1, sequence 3: The First Lead
- [ ] 12–15. See the brief, section 18
