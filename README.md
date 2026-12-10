# pointbloom

**Try it: https://pointbloom-tau.vercel.app**

Drop in a photo and it becomes fuzzy, moving point art. The AI runs in your browser: no server, no account, no API key, and your photo is never uploaded.

## What you can do

**Start**
- Use a file, the clipboard, your camera, or the built-in example photo.
- Open a saved project to carry on where you left off.

**Shape the picture**
- **Round frame** shows the whole scene. **Cut-out** keeps only the subject.
- Cut-out reach brings back parts the AI missed.
- A brush (Keep and Erase) fixes the cut-out by hand. It works in Cut-out only, on the main photo.
- Add up to 2 more photos as cut-out layers in front. Drag, resize and rotate them.

**Change the look**
- Fuzz, point size and density.
- Saturation, warmth and brightness (photos only, not text).
- Background: black, white or any color.

**Add text**
- Drag a text box, resize it with the corner handle, rotate it with the round handle.
- Pick a font and a color. Press Delete to remove the selected box.

**View**
- Scroll or pinch to zoom, drag to move around.
- Keys: arrows move, + and - zoom, 0 resets, Ctrl+Z undoes.
- Reduce motion keeps the picture still (it starts from your device setting).

**Save**
- PNG at 1x, 2x or 4x, a 6 second video, a 6 second looping GIF, or a self-contained animated web page.
- Share the PNG where your browser can share files.
- Saves show the whole picture unless you tick "Save only the zoomed view".

**Install and offline**
- It can be installed as an app.
- It works offline after one photo has been analyzed online.

The sidebar keeps photo, shape and saving in plain view. Everything else is folded into groups that remember whether they were open.

## Run it

It is plain static files. Serve the folder and open it:

    python -m http.server 8000

Then go to http://localhost:8000. Opening `index.html` straight from disk will not work, because browsers block module imports from files.

The first photo downloads about 70 MB of models, which the browser caches.

To run the small test: `node test.mjs`

## Limits

**Cut-out**
- The AI can miss parts of a subject or keep bits of background.
- Extra photos are always cut out and have no brush.

**Saving your work**
- Text and settings are autosaved in the browser.
- The photo, brush edits and extra photos are kept only in project files and saved pages.

**Output**
- 2x and 4x PNGs are limited by the device. Thin fuzz strands stay one pixel wide, so they look finer at 4x.
- The GIF is 480 pixels wide with 256 colors, so soft fuzz looks grainier than in the PNG. It can be several megabytes.
- The default text font comes from the viewer's device, so it differs between computers. The four bundled fonts look the same everywhere.

**Browser features**
- Offline mode needs one photo analyzed online first. The browser may clear the saved files if the device runs low on space.
- The camera needs your permission.
- The Share button only appears in browsers that can share picture files.
- With Reduce motion on, Save video and Save GIF refuse, because they would show a still picture.

## Built with

- [Transformers.js](https://github.com/huggingface/transformers.js)
- [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) for depth (Apache-2.0)
- [ormbg](https://huggingface.co/onnx-community/ormbg-ONNX) for cutting out the subject (Apache-2.0)
- Fonts Dancing Script, Caveat, Playfair Display and Inter, from the [Fontsource](https://fontsource.org) packages, under the SIL Open Font License 1.1 (license texts are in `fonts/`)
- Example photo: "Cat portrait" by Anton Petrov, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cat_portrait_(Unsplash).jpg), CC0 (public domain)

## License

[PolyForm Noncommercial 1.0.0](LICENSE). You may use, change and share the code for noncommercial purposes. Selling it or using it commercially is not allowed.

The libraries and models listed above have their own licenses.
