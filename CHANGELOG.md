# Changelog

What's new in Forward, newest first.

## 24 December 2026

### Changed
- **Daily challenges are now objectives, not just a run through some biomes.** Each day has one goal on one biome: score big, cross it untouched, survive one hazard type again and again, collect clean chains, grab diamonds, catch the silver pluses or race the clock. Bronze, silver and gold medals, and some days add a rule such as lights out, fast forward or slippery steering. A card shows the biome and your medal targets before you start.

### Added
- **Streak freezes:** you can bank up to three and buy them with shards on the main menu (press F). They can't be won. A missed day spends one automatically instead of breaking your streak. There is now a single streak for daily, weekly and gauntlet clears, shown on the main menu.
- **Weekly Trial:** three acts a week with different goals, all played under one rule. Clear all three and the week counts.
- **Weekly Gauntlet:** one huge themed descent about two tiers long, starting easy and ending far harder than a normal biome. A fall sends you back to the start of the zone with half your hearts and costs 3% of your score.
- The archive now has tabs for daily, weekly and gauntlet.
- The goal and medal pips show at the top of the screen while you play.

## 20 December 2026

### Added
- **A main menu,** with Normal Run, Daily Challenge and Archive. Weekly challenge, weekly gauntlet and skins are shown as coming soon.
- **Daily Challenge:** one fixed level a day, the same for everyone. It changes at midnight UTC. Pick any build, retry as often as you like, and earn shards.
- **Streak:** clear a current challenge each day to build one streak. Shards grow with your streak.
- **Archive:** play any past daily again. Its layout never changes.

### Changed
- The game is now split into several script files so new modes can be built side by side. Nothing about normal runs changed.

## 19 December 2026

### Added
- You get half a heart back at the start of every new biome.
- You can now buy as many potions at a checkpoint as you can pay for.
- A pale outline around jungle obstacles, so they're easier to see.
- A written how-to-play guide for screen readers and link previews.
- **A brand new dragon fight:** long, fierce and full of attacks, with new ones appearing the more you wound it. Five good shots bring it down.
- The dragon no longer announces anything. Watch it closely, and the floor too.
- While you aim, the whole dragon is on the move, and every wound makes its heart-stone smaller.
- **You can fly freely in the dragon fight,** anywhere in the lower half, and a short card tells you so before it starts.
- New dragon attacks that use the whole floor: no two ask the same thing of you.
- Falling to the dragon starts its fight over, with the dragon fully healed.

### Changed
- **A longer run:** every tier now visits all four of its biomes, each a little longer. Speed climbs more gently to match, and the ranks ask for more points.
- **Much bigger hazard previews at checkpoints:** one hazard to a page, zoomed right in, with the ship showing how to get through.
- **The moon's solar flare is easier to read:** the floor itself heats up to white, only the shelter craters stay dark, and the countdown numbers and rings are gone.
- The volcano arena is clear of blocks, and the dragon no longer kills you in one hit.
- Later tiers are a bit faster than before.
- Difficulty climbs more gently and the dragon's charge fills faster.
- **Damage:** plain blocks 1 heart, red 2, black 3 (no instant kills from blocks). Hazards at most 1.
- Every plain block now has a bright outline.
- **Difficulty rebalanced** after the easy version: harder again, a little short of where it started.
- **Healing pluses are twice as common**, and silver ones run away more slowly.
- **More than one way through:** wall-to-wall rows and crow flocks now have two gaps.
- **More time to react:** your ship sits lower on screen and top speed rises less.
- Removed gate blocks and piston presses (only one way through), blinking blocks (hard to see) and the tiny blocks.
- **Ranks now reward risky builds.** Half of a build's score multiplier counts towards your rank: Glass Cannon gets 1.3x, Ghost gets 0.925x.
- **Falling now costs points.** Each return to a checkpoint or dragon retry takes 3% off your final score, up to 30%. Your free second wind doesn't count.
- **The potion grows as you go:** 2 hearts before tier 2, then 3, 4 and 5 before tier 5. Anything over your maximum becomes armor, up to 2 hearts.
- Moving and spinning blocks hurt less than still ones of the same colour.
- Shock crystals are gone. In their place, drip puddles in the Cave give a short burst of speed.
- **Storm** has fewer blocks.
- The ground blends slightly faster between biomes.

### Patched
- A likely fix for the dragon and ship vanishing after a freeze: the old fight is gone, the new one is far lighter on your graphics and has no bright flashes, and the game pauses and repairs the screen if it freezes.
- Hazards no longer land on top of blocks or plug the only gap, and gaps are roomier.
- Changing build after dying no longer restarts the whole run.
- Fairer hitboxes on blocks and bats.
- Fewer impossible sections: blocks can no longer wall off the whole path, and moving blocks get room around them.
- Hazards no longer follow you into the next biome. They fade out and can't hurt you.
