# Bishop's Gambit 3D

An original single-player game of first-person battle chess. Command either army against the computer, fight over occupied squares, and take the opposing king.

## Play

Press **Run** in Loop (http://vybloop.com/). For a quick start, pick **Gauntlet** and play the queen. Tap **Cast** or left-click to send astral fire across the courtyard. Blink sideways with **Veil step** to recharge, then fire a piercing shot. Watch for the enemy wind-up and tap Guard just before impact.

- **Gauntlet** gives you two lives to beat six increasingly difficult rivals across three arenas. Parries, chains and quick wins increase your score.
- **Duel practice** lets you play either side of any pairing on d5. Try a pawn against a rook. Step sideways to clear the bishop’s line, call the shot and close with the spear.
- **Play match** lets you choose an army, opponent difficulty, arena and board independently.

High graphics are the default. A WebGL 2 browser with hardware acceleration gives the full 3D experience. If graphics initialization fails, a simpler CPU renderer keeps matches and duels in first person. Return to the menu and continue your match to retry WebGL. If loading stalls, use the on-screen fallback or wait 15 seconds. The game will switch automatically. Landscape gives the widest view on phones. The game scales its render resolution with the frame rate. Try Low graphics on older devices. The [design study](concept/README.md) and title illustration show the art direction. The playable game uses procedural Three.js models and joint animation.

### Exploring the courtyard

To see the view from the concept study, choose **Duel practice**, White pawn against Black rook, in **Highcourt**. Use **Settings → Graphics quality → High** for the most detail. On supported GPUs, the paving reflects the castle and fighters in real time. Reflections are available on Medium and High on desktop and High on touch devices. They switch off when the game reduces its rendering resolution under load. Software rendering uses simpler lighting and skips the reflection pass.

The gatehouse stands to the north, the chapel to the east and the keep to the south. Look west through the broken cloister to see the valley. Watch the spectators in the stands and the royals under the canopies react to hits, parries and victories. You can change your viewpoint by selecting different pieces. Movement during each duel stays inside its square. The distant mountains use a panoramic sky texture. The [texture prompts](concept/art-prompts.md) describe the original materials used in the scene.

### Boards and arenas

| Board | Movement |
| --- | --- |
| Classic | Full armies on an 8 × 8 board |
| Skirmish | Twelve fighters per side on b2 through g7. Pawns move one step and promote on the far playable rank |
| Fracture | Four chasms interrupt attacks, movement and bishop support. Knights can leap across them |

| Arena | Duel rule |
| --- | --- |
| Highcourt | Open courtyard with no terrain effects |
| Frostveil | Cross the blue rune to recover skill cooldown and stamina. The rune moves after use |
| Cinderfall | Stay inside the shrinking fire ring to avoid draining stamina |

### On your turn

Every mode stays in first person. Drag or use the arrow keys to look. Walk with WASD or the stick toward a glowing mark. Crossing the edge of your square commits the move. Gold marks mean a move and red marks start a duel. Where several moves line up, aim at the mark you want before walking. You can also tap the ground or aim and press **E**.

The 5 × 5 radar centers on your fighter. Your army’s home rank stays at the bottom and the arrow follows your gaze. Gold dots indicate moves, red rings mark duels and stars show bishop support. Use **Show threats** for enemy attacks. Tap an ally on the radar or in the courtyard to switch fighters. **Next fighter** or **F** cycles through fighters with legal moves. Pause to see recent moves.

Pieces move as in chess with two exceptions to special moves. There is no castling or en passant. A surviving pawn can promote to a knight, bishop, rook or queen. Check warns of danger and kings may enter combat. A defeated king loses the match. Three occurrences of the same position with the same side to move, or a side with no remaining moves, produce a draw.

### During a duel

| Action | Control |
| --- | --- |
| Move, aim | WASD, mouse or arrow keys |
| Strike, cast or shoot | Left click or F. Hold for a heavier attack |
| Guard or parry | Hold right click or R. Tap just before impact to parry |
| Evade | Space and a direction, or Space alone to step back |
| Duck | C or left Ctrl |
| Use the current fighter’s skill | E |
| Call a supporting bishop | Q |
| Pause | P or Escape |

On touch devices, steer with the left pad and drag the right side to look. Use the buttons to fight. Facing assistance, camera motion, graphics, field of view, sensitivity and audio are adjustable.

- Queens and bishops open 6.7 m from their opponent. Fire before they close or use the opening to flank. The duel radar magnifies the contested square, with a gold arrow for you and a red dot for your rival. Guard until a shot lands or sidestep it. A melee fighter who blocks a shot can rush forward and counter for 1.4 seconds.
- Swipe the Strike button or drag the mouse with the left button held. Swipe up to thrust, down for a low sweep, or sideways for a slash from either side. Release to attack. Holding for 0.36 seconds adds weight and drains extra guard.
- Guard early in a wind-up to feint. Crouch to evade a high cut or guard lower. A timed parry stuns the attacker and speeds up your counter. Land another hit within 2.1 seconds to chain. Skilled opponents read repeated cuts.
- Watch your stamina below the crosshair and the enemy’s under their health. Use a dodge to sidestep an attack or get behind a shield.

| Fighter | Skill |
| --- | --- |
| Pawn | Brace punishes a foe who closes with your spear |
| Knight | Lunge dashes in with a low sabre cut |
| Bishop | Shoot the crossbow at range or stab with the dagger inside 1.52 m. Frost lance reloads the crossbow and roots the target |
| Rook | Bash staggers the target and sets up a fast hammer strike |
| Queen | Cast astral fire at any distance. R guards with the blade. Veil step breaks roots, blinks in your movement direction and recharges a guard-piercing spell |
| King | Riposte counters a frontal melee strike for 1.6 seconds |

Win with three clean hits, or by leading after 20 seconds. The defender wins ties. The loser is removed and the winner holds the square. A bishop on an open diagonal can fire once per side. The bolt can stun either fighter. A shield can block it and ducking can evade it.

Higher power puts more pressure on a guard. Every fighter still needs three hits. Once per duel, each fighter has a chance to get **Second wind** on a clean, nonlethal hit. This restores stamina, reloads the weapon, and refreshes their skill. Odds are 8% plus 6 percentage points for each power tier the opponent has over them and 10 more when fighting on the last heart. A pawn facing a queen has a 26% chance per qualifying hit, rising to 36% on the last heart. Blocking and dodging prevent the roll.

The browser keeps one active match and your preferences in local storage. Practice and Gauntlet leave that match intact. Your Gauntlet best is saved, but leaving a run ends it. Continuing an unfinished duel restarts the encounter. Completed results survive a reload. Starting another full match replaces your save.

## Development

Use Node.js 22.12+ or 24. Install with `npm ci`, run locally with `npm run dev`, and run the board and duel tests with `npm test`. Run `node scripts/balance.mjs` to simulate 5,832 seeded bouts across both roles, all pairings, difficulties, arenas and three control strategies. Run `npm run build` to bundle the static site in `dist/`, then `npm run preview` to serve it locally. Loop builds the site and serves it with nginx on the assigned port.

The chess variant and AI live in `src/rules.js`. Combat runs independently of the renderer in `src/combat.js`. Melee attacks sweep segments against approximate body volumes, with direction and height checks for guards. The renderer in `src/arena.js` combines fighter rigs from `src/armor.js`, architecture from `src/castle.js`, terrain and effects from `src/realms.js`, and a reflected camera from `src/reflections.js`. Motion is procedural. The collision volumes approximate the visible meshes.

All runtime assets are served locally. The courtyard uses [Poly Haven materials and sky](public/licenses/arena.txt). The menu and the crowd’s nine face textures use [original generated artwork](concept/art-prompts.md). OpenAI Sound supplied the shield clash, crowd cheer and wind ambience. The game uses Three.js, Lucide, Inter, EB Garamond and Cinzel. See [license notices](public/licenses/).
