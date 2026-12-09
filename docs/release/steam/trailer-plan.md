# Penguin Peaks — Trailer plan

**Status: PLAN ONLY — no trailer clips were captured in this wave.**
The VM has no GPU and software rendering runs at ~0.35–1.1 fps at
1280×720 depending on VM load (`PERFORMANCE_REPORT.md` §1i/§1g;
SwiftShader floor, never hardware), so a watchable real-time
gameplay recording cannot be produced here. Nothing was faked: no mockup footage, no slideshow
presented as gameplay. The trailer is an owner/design action (owner
action 16) — the plan below is what to record, on real hardware,
when the owner does it.

## What the trailer must show (60–90 seconds, real gameplay only)

| # | Shot (seconds) | Content |
|---|---|---|
| 1 | 0–5 | Title screen → ▶ Start Adventure. Pebbles on the Sunset Shallows start island. |
| 2 | 5–20 | World 1: walking, jumping the stepping stones, collecting fish, reaching the checkpoint flag. |
| 3 | 20–35 | World 2: riding the moving platform; a crab patrol; the double-jump high ledge. |
| 4 | 35–50 | World 4: slippery ice, collapsing bridge, crystal caverns backdrop. |
| 5 | 50–65 | World 6: aurora sky, rune garden, a secret-ledge fish. |
| 6 | 65–80 | World 8: the final climb, the summit flag, campaign victory screen. |
| 7 | 80–90 | Title card: "Penguin Peaks — 24 levels, 8 worlds, 207 fish." No feature claim beyond the game. |

Rules: every frame is the game running on real hardware at 60 fps
(or the best the machine sustains — state it honestly in the
listing if it is not 60). No cinematic renders, no other game's
footage, no text claim the game cannot do. Music: the game's own
procedural music, recorded from the game — no licensed track the
owner does not hold.

## How to record (owner, on a Windows machine with a GPU)

1. Launch the packaged `PenguinPeaks.exe` (the CI artifact, SHA
   verified — see `../OWNER_ACCEPTANCE_GUIDE.md`).
2. Record with OBS Studio (free) or the Xbox Game Bar
   (Win+G): 1920×1080, 60 fps, game-audio capture on.
3. Play each segment live with keyboard or controller — do not use
   the test hook, teleports, or save edits for the trailer; the
   trailer is a customer promise, so it must be real play.
4. Cut to the plan above; keep each segment's HUD visible (hearts,
   fish count) so viewers see the real game.
5. Export H.264 MP4, 1920×1080. Steam's trailer upload takes the MP4
   directly; the Microsoft Store takes the same file.

## Why no clips were captured here (honest record)

- Software rendering on this VM: ~2–6 fps at 640×400, ~0.35–1.1 fps at
  1280×720 depending on VM load (see `../PERFORMANCE_REPORT.md` §1i/§1g). A "trailer" recorded
  here would be a slideshow, not gameplay.
- The six genuine screenshots in `screenshots/` are the real visual
  evidence this wave could produce honestly; the moving picture has
  to wait for hardware.
