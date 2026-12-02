# Two Layers Down: render farm

This repository renders the channel's 3D videos on GitHub's free Linux runners. Each video is split into about 20 chunks that render at the same time, and the chunks are then joined.

Only the code for each scene is here: HTML, models and cue timings. The narration, music and sound effects are mixed separately and joined to the finished picture afterwards.

Started by hand from the Actions tab (`render`), or with:

    gh workflow run render.yml -f video=<folder under videos/>
