# Forward

A top-down scrolling runner in a single HTML file. Your ship always moves up the screen. Dodge, collect, survive five tiers of biomes, then face the volcano dragon.

**Play:** https://elonxie2024-netizen.github.io/forward/
**Or locally:** download `index.html` and open it in a browser. No install, no build, no dependencies.

## Controls

| Input | Action |
|---|---|
| Mouse left/right, or arrow keys / A and D | Steer |
| Left click | Go faster |
| Right click | Go slower |
| Esc | Pause |

Going faster earns more points; slowing down earns less.

## How it plays

- **Pick a build** at the start of a run. Each one trades off steering, health and scoring.
- **Hearts** are your health (in half-hearts). Obstacles cost half a heart, a heart, two hearts, or are instant kills.
- **Diamonds** are worth points, and chaining them multiplies the bonus.
- **Green and silver pluses** heal you. They actively run away from you.
- **Five tiers, three biomes each**, then the dragon. Every biome has its own look, obstacles and 2-3 unique hazards.
- **Checkpoints** sit between tiers. Each one shows a briefing with live previews of the hazards ahead, and you can buy a potion with your points.
- **Dying** sends you back to the last checkpoint's briefing, with a second wind to get you going.
- **The volcano dragon** is the final boss. Fill the bullet-time meter, then aim to hit it. How you do decides your rank, from D up to S.

## Notes

- Best scores are saved in your browser (local storage), per build.
- Testing aid: type `cheeseburger` at any point to open a biome-skip grid once you are playing. It is a developer tool, so skip as you like but it is not part of a normal run.
- Made with Claude Code.
