# Louai Boudrahem, cyberpunk portfolio

A game-style portfolio. A 3D character stands in front of the Blackwall, follows the cursor with her eyes, and the camera flies to her when you open a section.

Plain HTML, CSS and JavaScript with three.js. No build step and nothing to install.

## Deploy on Vercel

Import this repository in Vercel and press Deploy. `vercel.json` already sets everything, so leave the build settings empty. The project name decides the address: `louai-boudrahem2` gives `louai-boudrahem2.vercel.app` if it is free.

## Run it on your computer

Opening `index.html` directly does not work, because browsers block these files from disk. Serve the folder instead, for example:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Is it slow?

Add `?fps` to the address, for example `https://your-site.vercel.app/?fps`. It shows the speed, the picture quality in use and which graphics card the browser picked. The site lowers its own quality until it runs smoothly. `?quality=5` (sharpest) to `?quality=1` (fastest) fixes the quality for testing.

## Change things

| What | Where |
|---|---|
| Projects, experience, skills, about, contact | `js/content.js` |
| Camera angles (`SHOTS`) and which section uses which (`SECTIONS`) | `js/content.js` |
| Music file and volume (`MUSIC`) | `js/content.js` |
| Hover and click sounds (`SFX`) | `js/content.js` |
| Distance of the Blackwall (`WALL_SIZE`) | `js/content.js` |
| Colours and layout | `css/style.css` |
| The Blackwall itself | `js/blackwall.js` |
| Project screenshots | `assets/shots/` |

## Credits

- 3D character: [Character Cyberpunk FREE 3d](https://sketchfab.com/3d-models/character-cyberpunk-free-3d-by-oscar-creativo-45469e72f0e04bd5bfbca71696dda0aa) by Oscar Creativo, [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Changed for the web: smaller textures, fewer triangles and compression. Non-commercial use only, and the credit in the Contact section must stay.
- Music: "Cyberpunk 2077 Phantom Liberty, Blackwall Daemons" (unofficial soundtrack). It belongs to its owners and no licence for it is given here.
- [three.js](https://threejs.org), MIT licence.
- Fonts: Tektur and Rajdhani, SIL Open Font License.

A personal fan-styled site, not affiliated with CD PROJEKT RED.
