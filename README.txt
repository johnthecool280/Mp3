DUN 3D INTRO FIX

Upload these two files to the ROOT of your Mp3 GitHub repository, replacing the existing files:
1. three_intro.js
2. sw.js

Do not delete or replace index.html, manifest.json, or your icon files. The existing index.html already loads three_intro.js.

The intro now loads Three.js 0.159.0 (the compatible global build) from jsDelivr, with unpkg as a fallback. The service-worker cache name is bumped to vtm-v62 so the browser requests the updated files.

After uploading, open your GitHub Pages site and refresh it. If the old version still appears, close the site tab and reopen it to let the updated service worker take effect.
