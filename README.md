# pointbloom

**Try it: https://pointbloom-tau.vercel.app**

Drop in a photo and it becomes fuzzy, moving point art. Add text boxes, drag them where you want, and save the result as a picture, a short video or a self-contained web page. Scroll or pinch to zoom and drag to move around; saves show the whole picture unless you tick "Save only the zoomed view". You can also pick the background color, the font and the PNG size, rotate text, undo changes, and save a project file to carry on later. Photos can come from a file, the clipboard, an example or your camera. In "Cut-out" a brush paints parts of the subject back in or out. It can be installed as an app and works offline after one photo has been analyzed online.

The AI runs in your browser. There is no server, no account and no API key, and your photo is not uploaded.

## Run it

It is plain static files. Serve the folder and open it:

    python -m http.server 8000

Then go to http://localhost:8000. Opening `index.html` straight from disk will not work, because browsers block module imports from files.

The first photo downloads about 70 MB of models, which the browser caches.

## Built with

- [Transformers.js](https://github.com/huggingface/transformers.js)
- [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) for depth (Apache-2.0)
- [ormbg](https://huggingface.co/onnx-community/ormbg-ONNX) for cutting out the subject (Apache-2.0)
- Fonts Dancing Script, Caveat, Playfair Display and Inter, from the [Fontsource](https://fontsource.org) packages, under the SIL Open Font License 1.1 (license texts are in `fonts/`)
- Example photo: "Cat portrait" by Anton Petrov, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cat_portrait_(Unsplash).jpg), CC0 (public domain)

## Limits

The cut-out can miss parts of a subject or keep bits of background. The default "Round frame" shows the whole scene. In "Cut-out", the "Cut-out reach" slider uses the depth map to bring missed parts back. The default text font is a script font from the viewer's device, so it differs between computers; the four bundled fonts look the same everywhere. Large PNGs (2x, 4x) are limited by the device, and the thin fuzz strands stay one pixel wide, so they look finer in a 4x picture. Your text and settings are autosaved in the browser; the photo and brush edits are only kept in a project file. The brush works only in "Cut-out". Offline mode needs one photo analyzed online first (that saves the app and the models in the browser), and the browser may clear them if the device runs low on space. The camera needs your permission, and the Share button only appears in browsers that can share picture files. "Reduce motion" starts from the device setting, keeps the picture still, and makes "Save video" refuse, because the video would be a still picture.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). You may use, change and share the code for noncommercial purposes. Selling it or using it commercially is not allowed.

The libraries and models listed above have their own licenses.
