# Third-party notices

| Asset | Author | License | Where |
| --- | --- | --- | --- |
| Furniture Kit, City Kit, Nature Kit (3D models) | [Kenney](https://kenney.nl) | CC0 1.0 | `public/models/**` (see `KENNEY-LICENSE.txt` in each folder) |
| RobotExpressive (animated robot avatar) | Tomás Laulhé, based on Quaternius | CC0 1.0 | `public/models/robot.glb` |
| [@pixiv/three-vrm](https://github.com/pixiv/three-vrm) | pixiv Inc. | MIT (below) | 3.3.0, bundled ES module served locally from npm |
| [Sendagaya Shino](https://vroid.pixiv.help/hc/en-us/articles/360013482714-Sendagaya-Shino) | VRoid Project | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/models/cast/rui.vrm` |
| [AvatarSample_4, Victoria Rubin](https://vroid.pixiv.help/hc/en-us/articles/360014900233) | VRoid Project | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/models/cast/mei.vrm` |
| [HairSample_Male](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use) | VRoid Project | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/models/cast/lan.vrm` |
| [AvatarSample_2, Vivi](https://vroid.pixiv.help/hc/ja/articles/360014900273) | VRoid Project | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/models/cast/cha.vrm` |
| [HairSample_Female](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use) | VRoid Project | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/models/cast/yuki.vrm` |
| [Sakurada Fumiriya](https://vroid.pixiv.help/hc/en-us/articles/360014788554-Sakurada-Fumiriya) | VRoid Project | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | `public/models/cast/aki.vrm` |
| three.js | three.js authors | MIT | 0.170.0 served locally from npm (see `node_modules/three/LICENSE`) |

The original cat, dog, gull and stylized lizard effects in `public/audio/` were generated with OpenAI Sound for this project.

The six short nonverbal effects in `public/audio/reactions/` were generated with OpenAI Sound for TideNest, cut from one effects recording, level-adjusted and encoded as mono MP3. The original café and cove loops, shore ambience and activity effects were also generated with OpenAI Sound for this project.

The optional outdoor audio feeds are provided by [Locus Sonus Vitae and its microphone contributors](https://locusonus.org/soundmap/) under the [sound map terms](https://locusonus.org/soundmap/policy/). The browser connects directly to the selected microphone.

The optional music stations connect to [Old Forge Radio](https://oldforge.tech/radio/). Lunar flyby audio is courtesy of [NASA, Artemis II](https://www.nasa.gov/artemisaudio/). These providers do not endorse TideNest. No third-party streams or episodes are bundled.

The Mandarin and English MP3s in `public/audio/azure/` are synthetic speech generated with Microsoft Azure AI Speech from TideNest’s fixed character lines. The source lines, voice names and generation tool are in `public/voice-lines.js`, `public/affection.js` and `scripts/azure-reactions.mjs`. No workspace content or live conversations are included in the pack.

Optional local weather uses [Open-Meteo](https://open-meteo.com/) [weather data](https://open-meteo.com/en/docs) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). TideNest groups weather codes into visual conditions. See the [API service terms](https://open-meteo.com/en/terms) for free non-commercial usage and commercial plans.

All other code in this repository is licensed under the MIT license (see `LICENSE`).

## VRM previews

The repository contains six adapted VRoid samples. The studio and optional villa style use five of them. The earlier Sakurada model remains in the repository. Source files were obtained from the [Shino](https://handy.moe/3d/sendagaya-shino/), [Victoria](https://handy.moe/3d/victoria-rubin/) [Vivi](https://handy.moe/3d/bibi/), [Sakurada](https://handy.moe/3d/sakurada-fumiriya/), [HairSample_Female](https://handy.moe/3d/hair-sample-female/) and [HairSample_Male](https://handy.moe/3d/hair-sample-male/) listings. The original embedded author, title and VRoid Hub permission links are retained. The `otherLicenseUrl` fields also describe the terms for files labelled `Other`. All six explicitly allow modification and redistribution. The models have resized textures and consolidated hair primitives. TideNest customizes colors, clothing drape, hair, poses and expressions at runtime in `public/cast-rig.js`, with additional face sculpting and iris shading in `public/cast-face.js`. The preview names describe local styling. Rui uses Shino with a white shirt and pleated skirt in `public/cast-academy.js`. Aki and Mei use separate instances of Victoria, with Aki styled in `public/cast-autumn.js`. Yuki uses HairSample_Female with fox ears, silver hair, trim and three tails in `public/cast-snow.js`. Jin and Yuki wear original heeled shoes in `public/cast-pumps.js`. Lan and Heng share HairSample_Male. Lan has a swimming variant in `public/cast-sport.js`. Heng has custom glasses, a swept fringe and a nautical jacket in `public/cast-heng.js`. Jin is a second design built on HairSample_Female, with custom hair, jewelry, garment shaping, skinning and fabric shaders in `public/cast-director.js`.

## @pixiv/three-vrm

```text
Copyright (c) 2019-2024 pixiv Inc.

MIT License

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
