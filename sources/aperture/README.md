# Aperture

Explore a rangefinder camera with a ten-blade iris and five glass elements.
Use **Explode** to separate the lens groups, **Focus** to extend the barrel,
and **Iris** to see the blades up close. The lens demonstrates mechanical
movement and refraction. It does not simulate image formation on a sensor.

Render from the repository root with the [MuTracer CLI](https://github.com/pissang/mutracer/tree/dev/cli).

```sh
mutracer-node still sources/aperture/aperture.mjs -o aperture.png
mutracer-node still sources/aperture/aperture.mjs --set view=Assembly --set explode=100 -o assembly.png
```

Procedural scene by Yi Shen, [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
