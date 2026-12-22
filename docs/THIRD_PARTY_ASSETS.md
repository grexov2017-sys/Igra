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
