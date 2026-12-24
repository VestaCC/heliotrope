# Heliotrope

**Play it: https://heliotrope-nine.vercel.app**

**You don't play the plant. You play the sun.**

A 3D pixel-art browser game about how plants really move. You carry the last spark of sunlight through sixteen dark ruins. Vines grow toward your light, or away from it, and everything they pass comes back to life.

## Play

Open `dist/index.html` in a browser. It is one file with no server, install or internet connection needed.

|                                              | Mouse      | Keyboard       | Touch        |
| -------------------------------------------- | ---------- | -------------- | ------------ |
| Move the sun                                 | Move       | Arrows or WASD | Drag         |
| Blaze: burn brambles, but not your own tip   | Hold left  | Space          | Blaze button |
| Prune: pull a vine back and get its sap back | Hold right | Shift or X     | Prune button |

R restarts, Esc pauses, M mutes.

## What is in it

- 16 levels in four chapters, each built on a real plant behaviour: phototropism, flowers that keep hours, glowing fungi, and monstera seedlings that grow toward the dark.
- The Climb, a tall generated tower with frost rising below you.
- A planet that turns green patch by patch as you finish levels, sixteen field notes and an ending.
- All art, sound and music is made in code. Growing vines play the melody.

The light on screen and the light the plants feel follow the same line-of-sight rule, so a plant grows exactly where you can see it is lit.

## Develop

```bash
npm install
```

```bash
npm run dev
```

`npm run dev` serves the game at http://localhost:5173 and rebuilds it on every reload. `npm run build` writes `dist/index.html`. `npm test` runs the tests, `npm run lint` checks the code, and `npm run format` tidies it.

| Folder          | What is in it                                                                      |
| --------------- | ---------------------------------------------------------------------------------- |
| `src/game`      | The rules, with no graphics or sound, so they can be tested alone                  |
| `src/autopilot` | Plays by itself, and proves that every level can be finished with all three pollen |
| `src/render`    | Everything that is drawn: the level, the planet, the artwork and the shaders       |
| `src/audio`     | Music and sound effects                                                            |
| `src/ui`        | Menus, hints and the bars around a level                                           |
| `src/app`       | Screens, input, saved progress and the main loop                                   |
| `test`          | Tests of the rules and of saved progress                                           |
| `tools`         | Checks of the built game in a real browser                                         |

After a build, try `node tools/check-interface.js`, `node tools/play-levels.js 1 4` or `node tools/play-in-firefox.js 1 3`. The first two use the Chromium that Playwright installs. Set `CHROMIUM` to use another one, and `SCREENSHOTS` to choose where pictures go.

The code follows [Prettier](https://prettier.io) and the [ESLint](https://eslint.org) rules in `eslint.config.js`.

Built with [three.js](https://threejs.org) (MIT) and the Jersey fonts (SIL Open Font License).
