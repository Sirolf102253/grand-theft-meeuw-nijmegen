# Grand Theft Meeuw Nijmegen

Een open-world browsergame van Nijmegen en omstreken (Lent, Oosterhout, Elst,
Beuningen, Weurt, Wijchen, Heilig Landstichting en de Ooijpolder): rijden,
vliegen, varen en als meeuw over de stad zweven. Gebouwd met Three.js, volledig
op basis van Nederlandse open data.

Het gebied is 17 × 17 km, van RD x 176000–193000 en y 422000–439000.

## Spelen

Online via GitHub Pages, of lokaal met een willekeurige statische webserver:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Op een telefoon: open de site en kies "Toevoegen aan startscherm"; het spel start dan schermvullend met een eigen icoon.

| | Toetsenbord | Telefoon |
|---|---|---|
| Auto | W/S gas en rem, A/D sturen, Shift turbo, Spatie handrem | joystick, Turbo, Rem |
| Vliegtuig | W stijgen, S dalen, A/D bochten, Shift vol gas, Ctrl langzaam | joystick, Gas, Rem |
| Boot | als de auto, alleen op water | joystick, Turbo, Stop |
| Vogel | als het vliegtuig, Spatie flappen, landen op daken kan | joystick, Snel, Flap |
| Overal | 1–4 voertuig, M kaart, N dag/avond/nacht, C camera, R terugzetten, H hulp | knoppen bovenin |

Op de kaart (M of tik op de minimap) tik je ergens om erheen te springen.

## Databronnen

| Wat | Bron |
|---|---|
| Hoogte (maaiveld) | AHN DTM 0,5 m via PDOK WCS, verwerkt tot een 10 m-raster |
| Bomen | AHN DSM min DTM: lokale maxima van de vegetatiehoogte (232k bomen) |
| Gebouwen | 3D BAG LoD1.3 (239k gebouwdelen) met hoogte; zadeldaken waar het dak schuin is |
| Wegen, spoor, bruggen | BRT TOP10NL wegdeel- en spoorbaandeel-hartlijnen; brugdekhoogte uit de AHN DSM |
| Water | BRT TOP10NL waterdeel-vlakken, waterpeil uit de AHN langs de oever |
| Wijk- en buurtnamen | CBS Wijken en Buurten 2024, TOP10NL plaatsen |
| Luchtfoto | PDOK Luchtfoto Actueel (HR), 1 km-tegels van 768 px |

## Data opnieuw maken

```sh
pip install numpy scipy shapely pillow tifffile imagecodecs pyproj
python3 tools/fetch.py /tmp/raw          # ~700 MB ruwe data
python3 tools/process.py /tmp/raw data
```

`process.py` schrijft:

- `terrain.txt` — gzip in base64; 1700 × 1700 hoogtes en waterpeilen (int16, decimeters, per rij delta-gecodeerd)
- `meta.json` — straatnamen, buurten, plaatsen, bruggen, hoogspanningsmasten
- `overview.jpg` — luchtfoto van het hele gebied, voor verre tegels, de minimap en de kaart
- `tiles/a_I_J.jpg` — luchtfoto per km²
- `blocks/b_I_J.json` — per 2 × 2 km: per km² gebouwen, bomen, wegen en waterpolygonen (gzip in base64)

## Code

- `js/world.js` — terreinraster, tegels streamen, geometrie van gebouwen, bomen, wegen, bruggen en water, plus de shader voor gevels met ramen
- `js/vehicles.js` — modellen en arcadefysica van auto, vliegtuig, boot en vogel
- `js/main.js` — renderer, lucht en dag/nacht, besturing (toetsenbord en touch), camera, HUD, minimap en kaart
