# Astrix: Wallpaper Engine scene

A cinematic real-time 3D wallpaper for the Astrix Discord bot. It shows a glass-and-neon asterisk
emblem floating over a wet, reflective floor, with a volumetric light beam, drifting dust,
out-of-focus bokeh lights, bloom, film grain and mouse parallax. Built with Three.js and
bundled into `astrix.js`, so it runs fully offline.

## Install

1. Copy this `astrix` folder to your Windows PC.
2. In Wallpaper Engine, choose **Open Wallpaper → Open from File** and pick `index.html`.
3. For mouse parallax, turn on **Settings → General → Mouse input** (on by default for web wallpapers).

## Settings

| Setting | What it does |
|---|---|
| Scheme / Accent color | Neon core gradient, floor light, horizon glow and bokeh tint |
| Bot name, Tagline, Show name | Text in the top-left corner |
| Show clock, 24-hour clock | Clock in the top-right corner |
| Render quality | Low / Medium / High. Use Low on laptops or integrated graphics |
| Glow strength | Bloom amount |
| Light beam | The overhead volumetric light |
| Dust particles, Spin speed, Mouse parallax | Atmosphere and motion |
| React to audio | The neon and lights pulse with your system audio |
| Status URL | Optional. A JSON endpoint from your bot; shown bottom-left |

The wallpaper also respects Wallpaper Engine's FPS limit.

## Live status (optional)

Have the bot serve JSON over HTTP, for example with discord.js:

```js
require("http").createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify({
    status: "online",
    servers: client.guilds.cache.size,
    ping: client.ws.ping + " ms",
    uptime: Math.floor(client.uptime / 3.6e6) + " h",
  }));
}).listen(8787);
```

Set **Status URL** to `http://localhost:8787`. Every top-level key with a plain value becomes a row.

## Editing the scene

The readable source is in `../src/main.js`. After changing it:

```
cd ../src && npm install && npm run build
```
