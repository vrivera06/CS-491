# Paddle Ball

A classic Pong-style paddle game built with plain HTML5 Canvas and JavaScript — no build step, no dependencies.

## How to run

Open `pong.html` directly in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000/pong.html
```

## Controls

- **↑ / ↓ arrow keys** — move your paddle (right side)

The computer controls the left paddle.

## Features

- 600×300 canvas playfield
- Fancy boxed scoreboard with a live game timer
- Smooth 60 FPS game loop
- Beatable AI opponent

## Customization

Game settings live at the top of the `<script>` block in `pong.html`:

| Setting | Value | Notes |
|---|---|---|
| Ball color | blue | |
| Paddle color | orange | |
| Background | navy | |
| AI difficulty | 0.7 | medium |
| Ball speed | 4 | normal |
| Paddle speed | 5 | normal |
| Paddle width | 8 | thin |
| Paddle height | 60 | short |

The `design.md`, `requirements.md`, and `tasks.md` files document the spec this game was built from.
