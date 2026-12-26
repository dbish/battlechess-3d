# Iron Gambit

An original single-player game of first-person battle chess. Command either army against the computer, fight over occupied squares, and take the opposing king.

## Play

Press **Run** in Loop. Choose **Play match** for a full game, or **Duel practice** to play either side of any pairing on d5. Start with the white pawn against the black rook. Step sideways to clear the bishop’s line, call the shot and close with the spear.

A desktop browser with WebGL 2 and hardware acceleration is recommended. The title illustration and the [original design study](concept/README.md) show the visual target. The game itself uses real-time Three.js geometry, joint animation and a compact combat simulation. It has one courtyard and a computer opponent. It does not include online multiplayer, motion capture or a native Unreal build.

### On your turn

Drag to look around, click a destination to move, or click a friendly fighter to take control. Use **Next fighter** to cycle. Open the tactical map with **Tab** or the miniature board. Select a fighter, then a destination. Gold dots mark moves, red circles mark duels and stars show friendly bishop support. **Show threats** highlights enemy attacks.

Pieces move as in chess with two exceptions to special moves. There is no castling or en passant. A surviving pawn can promote to a knight, bishop, rook or queen. Check warns of danger and kings may enter combat. A defeated king loses the match. Three occurrences of the same position with the same side to move, or a side with no remaining moves, produce a draw.

### During a duel

| Action | Control |
| --- | --- |
| Move, aim | WASD, mouse or arrow keys |
| Strike | Left click or F. Hold for a heavy strike |
| Guard or parry | Hold right click or R. Tap just before impact to parry |
| Evade | Space and a direction, or Space alone to step back |
| Duck | C or left Ctrl |
| Use the current fighter’s skill | E |
| Call a supporting bishop | Q |
| Pause | P or Escape |

On touch devices, move with the left pad, drag to look and use the combat buttons. Facing assistance, camera motion, graphics, field of view, sensitivity and audio are adjustable.

Win with two clean hits, or by leading after 15 seconds. The defender wins ties. The loser is removed and the winner holds the square. A bishop on an open diagonal can fire once per side. The bolt can stun either fighter. A shield can block it and ducking can evade it.

The browser keeps one active match and your preferences in local storage. Practice leaves that match intact. Continuing an unfinished duel restarts the encounter. Completed results survive a reload. Starting another full match replaces your save.

## Development

Use Node.js 22.12+ or 24. Install with `npm ci`, run locally with `npm run dev`, and run the board and duel tests with `npm test`. Run `npm run build` to bundle the static site in `dist/`, then `npm run preview` to serve it locally. Loop builds the site and serves it with nginx on the assigned port.

The chess variant and AI live in `src/rules.js`. Combat runs independently of the renderer in `src/combat.js`. Melee attacks sweep segments against approximate body volumes, with direction and height checks for guards. The armor and stage are constructed in `src/armor.js` and `src/arena.js`. Motion is procedural. The collision volumes approximate the visible meshes.

All runtime assets are served locally. The courtyard uses [Poly Haven materials and sky](public/licenses/arena.txt). The menu uses [original generated artwork](concept/art-prompts.md). OpenAI Sound supplied the shield clash and wind ambience. The game uses Three.js, Lucide, Inter, EB Garamond and Cinzel. See [license notices](public/licenses/).
