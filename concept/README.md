# The Fight for d5

Original design study and production estimates. See the [game guide](../README.md) for the playable browser version.

[Open the illustrated six-page brief](The-Fight-for-d5.pdf) · [See the six fighters](pieces.png) · [Read the art prompts](art-prompts.md)

![A pawn faces a rook with a spear and buckler at eye level. Concept art.](pawn.png)

## The question worth testing

Would a player make a different chess move because of the fight it sets up?

[FPS Chess](https://store.steampowered.com/app/2021910/FPS_Chess/) already puts players inside individual pieces for shooter duels. The opportunity here is to make the *surrounding position* matter throughout a melee exchange. Use a shield to break a line of sight, crouch under a blade or step out of a friendly archer’s way. Try making the very first fight feel different when one distant piece moves.

## One playable encounter

Start from this training position with White to move. The kings mark the two sides and stay idle. Let the player take either role against a simple bot.

| Setup | FEN |
| --- | --- |
| Open after the pawn moves | `1k6/8/8/3r4/4P3/8/6B1/K7 w - - 0 1` |
| Blocked by a second white pawn | `1k6/8/8/3r4/4P3/5P2/6B1/K7 w - - 0 1` |

1. Preview the white pawn’s attack from e4 to d5. Temporarily clear e4 for the support calculation. The white bishop on g2 can now see d5 through f3 and e4 in the first setup only.
2. Enter d5 from the southeast at eye height. Start with the rook at the center and the pawn three meters away. Let the player look, move and aim independently. Test an eight-meter square with a visible brass boundary and a short recovery step at its edge.
3. Give the pawn a single call for support. The bishop takes aim with an audible cue, then fires at chest height down the original diagonal. A shield stops the bolt. A body hit briefly staggers either fighter. The bolt cannot score a kill. End its travel at the far edge of d5.
4. Play the same encounter from behind the rook’s shield. Raising it should obscure part of the player’s view. Can the rook pin the pawn in the firing line before it slips past?
5. Resolve two clean hits or a 15-second time limit. Higher hit count wins, with ties going to the defender. Update the board once, return control to Black and offer a quick replay from either side.

Test ten players in alternating setup order. Record time, result, support call, shield contact and each fighter’s position at release. Ask what they changed and why. A useful early signal would be six players deliberately changing tactics between positions and eight able to explain their loss. If the bolt dominates every duel, lengthen the warning. If nobody cares, try moving the shot line across an escape route.

## What counts as chess here?

The proposed mode keeps chess movement and obstruction. Defenders can kill attackers. That breaks the ordinary guarantee that capturing a checking piece gets you out of check. Under the [FIDE rules, articles 1.4 and 3.9](https://handbook.fide.com/chapter/E012023), a player cannot leave their king in check and the king is never captured.

For this variant, show threats before commitment, allow the king to fight and end the game when a king loses a duel. Start without castling or en passant. Promote a pawn only if it survives a move to the last rank. For a longer trial, add a draw on a third identical position with the same side to move or if the side to move has no move.

If preserving competitive chess is the priority, keep standard legal moves, captures and checkmate. Let the defender earn a separate combat score for surviving exchanges. That protects chess tactics at the cost of making combat less consequential. Test the higher-stakes variant first.

## From a test to a finished game

- **First four to eight weeks.** An experienced gameplay developer with part-time animation help can aim for the fixed encounter above using borrowed or placeholder rigs. Use a browser build for quick Loop playtests or go straight to Unreal if production reuse matters. Include a side-view debug replay to compare blade contact with what the player saw.
- **Three to five additional months.** For a polished demo, cover gameplay, character animation, technical art, environment art, sound and playtesting across four to six people. Finish the two fighters, keep the bishop as a supporting actor and fill the board with inexpensive stand-ins. Test on a named target PC at 60 fps before approving more costumes.
- **Twelve to twenty-four additional months.** A rough planning range for a small PC production is eight to fourteen people, one arena, six playable roles, two liveries, AI and no online service. Share one humanoid skeleton. Six roles already give 36 attacker/defender combinations including mirror matches. Build reactions by impact direction and weapon type so a new weapon does not require six bespoke executions.
- **Online play would change the plan.** If competitive multiplayer is the goal, test two clients with simulated latency during the first phase. Give the server authority over the board and hit results. Measure how often a player sees a block locally that the server rejects before investing in final animations.

The brief prices these as separate stages with a placeholder labor rate. They are planning assumptions, without vendor quotes or measured development speed. Re-estimate after timing the first two complete characters.

## Production references

[Torn Banner’s melee combat notes](https://chivalry2.com/2022/03/24/advanced-combat-twitch-stream-recap/) show how timing and direction can create counters. Start with a much smaller move set. For PC, [Unreal’s first-person rendering](https://dev.epicgames.com/documentation/en-us/unreal-engine/first-person-rendering) offers separate weapon framing. Keep collision in world space. [Motion Warping](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-warping-in-unreal-engine) can help line up a recovery step. Use [Epic’s Lumen performance guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-performance-guide-for-unreal-engine) to plan lighting tests. [Pixel Streaming](https://dev.epicgames.com/documentation/en-us/unreal-engine/pixel-streaming-in-unreal-engine) is an option for browser access if a separate rendering host and acceptable input latency are available.
