# Christmas Express

Ride a miniature steam train through a family flat by daylight. The 99 m loop
takes five minutes at 1×. The train descends from the ceiling, passes the
Christmas tree at two heights and climbs back up beside the bookshelves.

Press **Space** in the MuTracer viewer to play or pause. The default
**Journey** edit starts above the sofa and switches between onboard
and trackside views. At 2:20 it passes the ornaments at rail height.
Choose one of three onboard cameras to stay on the train throughout.

- **Driver** looks forward over the chimney.
- **Carriage** looks past the gifts towards the engine from the rear coach.
- **Look back** faces the parcels and rear coach from the cab.

Turn off **Direct sun** for softer shadows under diffuse daylight.
Exposure adapts gradually in tunnels and more quickly on returning to sunlight.

Choose a fixed camera and scrub to the indicated time to see the train.

| View | Time | Landmark |
| --- | --- | --- |
| Living room | 0:02 | Ceiling track above the sofa |
| Spiral | 0:35 | Descent beside the TV |
| Supper | 1:34 | Red bridge above the table |
| Gift wagon | 2:18 | Close-up of the parcels on the bend |
| Christmas tree | 2:20 | Heading around the tree |
| Tunnel | 2:45 | Leaving the TV cabinet |
| Under the tree | 2:50 | Below the lowest branches |
| Study | 4:10 | Climb by the bookshelves |
| Above the sofa | 0:00 | Engine against the living room window |

## Render

Keep `millwork.glb` beside `home-railway.mjs`. From the assets repository
root, render a still or the full 7,200-frame trip. The video command uses
1 spp with OIDN 3 Temporal.

```sh
mutracer-node still sources/home-railway/home-railway.mjs --set "view=Gift wagon" --t 138 -o gifts.png
mutracer-node render sources/home-railway/home-railway.mjs --spp 1 --denoise oidn3-temporal -o christmas-express.mp4
```

Add `--set view=Driver` to the render command for an uninterrupted front view.
A still or clip started inside a tunnel can differ in brightness from the
same frame in the full ride.

## Credits

Original scene and materials. The parts modeled in Sculta are included
in `millwork.glb`. You can run the scene without installing Sculta.
