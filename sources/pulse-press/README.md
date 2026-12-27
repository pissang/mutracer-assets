# Pulse Press

Three vinyl balloons flatten under pneumatic stamps, spring off their
anvils and wobble back into shape. Press **Play** in the MuTracer web viewer
or drag the timeline to inspect a collision.

Expand **Pulse Press** above the timeline. **Wave** strikes from left to
right, **Reverse** from right to left, and **Unison** presses all three at
once. Choose **Close** for the center balloon or **Side** to compare the
three profiles. Switch between **Citrus** and **Candy** for different colors.

The six-second shot repeats a two-second cycle. Each balloon collides
with its own stamp and anvil. The balloons cannot touch one another.
The web viewer and CLI need network access for Rapier 0.21.0. The native
viewer cannot open this sketch.

## Render from this folder

```sh
mutracer-node validate pulse-press.mjs --preset balanced
mutracer-node still pulse-press.mjs --t 0 --set view=Close --spp 32 -o press.png
mutracer-node render pulse-press.mjs --set beat=Unison --set paint=Candy --preset balanced -o pulse.mp4
```

Original procedural geometry and artwork. Physics by
[Rapier](https://github.com/dimforge/rapier) (Apache-2.0).
