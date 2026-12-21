FROM node:24-bookworm-slim@sha256:57701ab7c5e907b8a28c043c4ae5dad66156fc2016bc05602f07d688cf2c0202
WORKDIR /srv/frostfire
COPY --chmod=0444 Frostfire-Save.html Frostfire-3D.html Frostfire-Lobby.html arena-core.js loot.js raid-rules.js save-format.js ./
COPY --chmod=0444 siege/art/team.webp ./siege/art/
WORKDIR /srv/frostfire/server
COPY --chmod=0444 server/arena.mjs server/main.mjs server/raid.mjs server/raid-saves.mjs server/zone.mjs server/zone-game.mjs server/zone-rules.mjs server/schema.sql ./
USER node
ENV HOST=0.0.0.0 PORT=3000 FROSTFIRE_DATA=/home/node/frostfire
EXPOSE 3000
CMD ["node", "main.mjs"]
