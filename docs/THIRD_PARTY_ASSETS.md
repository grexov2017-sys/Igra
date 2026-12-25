# Third-party visual assets

## Microsoft Fluent UI Emoji

The Rebus game uses the 3D-style PNG artwork from the public Microsoft Fluent UI Emoji repository:

- Source: https://github.com/microsoft/fluentui-emoji
- Asset directory pattern: `assets/<Emoji Name>/3D/<emoji_name>_3d.png`
- Runtime CDN mirrors: jsDelivr and raw.githubusercontent.com
- License: MIT
- Copyright: Microsoft Corporation

These are pre-rendered PNG illustrations created in 3D space for a flat display. They are **not editable or interactive GLB/GLTF meshes**. The Rebus generator restricts picture clues to the curated asset registry, and a semantic emoji fallback is used if a remote image cannot be loaded.

The following MIT notice applies to the Fluent UI Emoji artwork:

```text
MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE
```


## Local asset pipeline and release rights gate

The project now has a local resource manager at `games/resource-manager.js` and a versioned registry at `assets/manifest.json`. Resource categories are separated into game images, menu music, gameplay music, victory music, sound effects, 3D models/textures and fonts. The standalone builder embeds both the manager and the manifest; the multi-file build loads the manager locally.

**No new MP3 or third-party image binaries have been approved or added by this change.** The top-level `music` file is a legacy list of five historical track paths, not a directory containing those MP3 files. Those tracks must not be assumed present or licensed. The new asset directories contain README placeholders until each actual file has documented redistribution rights. A new CI gate scans every shipped media file, requires a matching manifest entry and license record, checks explicit redistribution/commercial-use flags, and recomputes SHA-256.

Before adding an asset, record the source, creator/rightsholder, license version, allowed redistribution/modification, required attribution, copyright/NOTICE text and SHA-256. For music, check both composition rights and sound-recording/master rights. Use `docs/LEGAL_COMPLIANCE.md` and `docs/ASSET_PIPELINE.md` as release gates.
