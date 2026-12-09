# pointbloom

**Try it: https://pointbloom-tau.vercel.app**

Drop in a photo and it becomes fuzzy, moving point art. Add text boxes, drag them where you want, and save the result as a picture, a short video or a self-contained web page. Scroll or pinch to zoom and drag to move around; saves show the whole picture unless you tick "Save only the zoomed view".

The AI runs in your browser. There is no server, no account and no API key, and your photo is not uploaded.

## Run it

It is two static files. Serve the folder and open it:

    python -m http.server 8000

Then go to http://localhost:8000. Opening `index.html` straight from disk will not work, because browsers block module imports from files.

The first photo downloads about 70 MB of models, which the browser caches.

## Built with

- [Transformers.js](https://github.com/huggingface/transformers.js)
- [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) for depth (Apache-2.0)
- [ormbg](https://huggingface.co/onnx-community/ormbg-ONNX) for cutting out the subject (Apache-2.0)

## Limits

The cut-out can miss parts of a subject or keep bits of background. The default "Round frame" shows the whole scene. In "Cut-out", the "Cut-out reach" slider uses the depth map to bring missed parts back. Text uses the fonts on the viewer's device.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). You may use, change and share the code for noncommercial purposes. Selling it or using it commercially is not allowed.

The libraries and models listed above have their own licenses.
