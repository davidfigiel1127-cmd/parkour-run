# Asterisk: Wallpaper Engine workspace

An animated web wallpaper for the Asterisk Discord bot: a glowing, slowly spinning asterisk,
drifting particles, a clock, and an optional live status panel.

## Install

1. Copy this `asterisk` folder to your Windows PC.
2. In Wallpaper Engine, click **Open Wallpaper → Open from File** and pick `index.html`.
   (Or open the Editor, choose **Create Wallpaper**, and drop `index.html` in.)
3. Change the settings in the wallpaper's properties panel on the right.

## Settings

| Setting | What it does |
|---|---|
| Scheme / Accent color | The two gradient colors (default Discord blurple and pink) |
| Bot name, Tagline | The text under the logo |
| Show clock, 24-hour clock | Clock in the top-right corner |
| Particle count, Spin speed | Animation density and speed |
| React to audio | The asterisk pulses with your system audio |
| Status URL | Optional. A JSON endpoint from your bot; shown bottom-left |

## Live status (optional)

Have your bot serve JSON over HTTP, for example with discord.js plus a tiny HTTP server:

```js
require("http").createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" });
  res.end(JSON.stringify({
    status: "online",
    guilds: client.guilds.cache.size,
    ping: client.ws.ping + " ms",
    uptime: Math.floor(client.uptime / 3.6e6) + " h",
  }));
}).listen(8787);
```

Then set **Status URL** to `http://localhost:8787`. Every top-level key with a plain value
becomes a row. Keep the CORS header, or the wallpaper can't read the response.
