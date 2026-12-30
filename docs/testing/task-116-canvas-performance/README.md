# Task 116 (6.20): canvas benchmark

A small page that opens the real canvas editor (`CanvasEditor` with `CanvasStage`) with the 2,000 strokes of Task 035, and measures how fast it is. It is not part of the Toonverse app.

## How to run it

From the repository root:

```
npx vite build docs/testing/task-116-canvas-performance
npx vite preview docs/testing/task-116-canvas-performance
```

Open http://localhost:4173, press **Run all measurements** and leave the mouse alone for about a minute. The results appear under the editor. The build goes to a `dist` folder, which Git ignores.

To measure an older version of the canvas, copy this folder to the same place in a checkout of that version and run the same commands there.

## What it measures

| Drawing                               | Why                                         |
| ------------------------------------- | ------------------------------------------- |
| All 2,000 strokes on the active layer | The hardest case. Task 035 did not test it. |
| All 2,000 strokes on another layer    | The same case as in Task 035.               |
| 10 layers of 200 strokes              | The most layers a Free account can have.    |

- **Frames:** the time between two pictures of the browser. 16.7 ms is 60 pictures per second, the most this screen can show.
- **Pointer to paint:** from a pointer move to the canvas paint that shows it.
- **Zoom:** where the zoom starts and ends, and its largest change from one picture to the next. The times alone do not show a jump: a zoom that jumps by 50% can still come on time.
- The page makes one mouse event per picture: 120 steps for drawing, erasing and panning, and 40 small steps for zooming.
- It also turns the wheel in whole notches of 100 pixels, as a real mouse wheel does: slow (150 ms apart), fast (15 ms) and in a burst (4 ms, so several arrive in one picture).
- `strokes.js` makes the strokes from the seed of Task 035 and checks that they are the same ones.

## Test in a visible browser, 2026-12-30

**Status: the scripted measurements and functions passed. The first check by hand then found a zoom problem, which was fixed (see below).** In this test a script, not a person, moved the mouse and pressed the keys in a visible Chrome window.

- **Environment:** Chrome 159.0.8154.113, Windows 11 Pro, AMD Ryzen 5 4500U, 15.4 GB RAM, screen scaling 150%, page 1226 x 643. The script sent a mouse move every 8 ms, like a normal mouse.
- **Pages:** this benchmark page (production build), and the real Toonverse frontend (`npm run dev` with `VITE_USE_MOCKS=true`). No page of the app shows the canvas before Task 117. So the script loaded the real `CanvasEditor` and the test strokes into the running app, without changing its code.

Median and 95% of the times between two pictures, 2,000 strokes on the active layer:

| Action               | Before            | After          | After, in the app (development build) |
| -------------------- | ----------------- | -------------- | ------------------------------------- |
| Draw slowly          | 199.9 / 349.9 ms  | 16.7 / 16.8 ms | 16.7 / 33.4 ms                        |
| Draw fast            | 199.9 / 200.1 ms  | 16.7 / 17.0 ms | 16.7 / 17.0 ms                        |
| Erase                | 199.8 / 216.7 ms  | 16.7 / 16.9 ms | 16.7 / 17.1 ms                        |
| Hand tool            | 33.2 / 49.9 ms    | 16.7 / 33.4 ms | 16.7 / 33.4 ms                        |
| Space and drag       | 33.3 / 50.0 ms    | 16.7 / 33.3 ms | 16.7 / 33.4 ms                        |
| Wheel, in to 400%    | 16.7 / 133.4 ms   | 16.7 / 17.1 ms | 16.7 / 17.2 ms                        |
| Wheel, out to 25%    | 66.7 / 1,899.4 ms | 16.7 / 17.0 ms | 16.6 / 17.0 ms                        |
| Undo, redo (a click) | 196, 194 ms       | 27, 29 ms      | 149, 150 ms                           |
| Show the layer       | 416 ms            | 51 ms          | 176 ms                                |

- **Longest wait after the change:** 50.1 ms between two pictures, once in the Hand tool.
- **Functions:** drawing, erasing, undo and redo (buttons and keys), Hand, Space, wheel zoom, Fit, hide and show, lock and unlock worked. So did moving a layer up and down, with 10 layers of 200 strokes. A locked layer took no stroke. There were no console errors.
- **Not confirmed here:** drawing accuracy, and that every pixel is the same as before. This check needs a window nobody touches, and it was disturbed 15 times and closed once. Without a visible window it passed (see `results.txt`).
- **Runs that do not count:** the real mouse was also moving over the window in several runs. Those runs had extra strokes, other pan distances, one wrong layer order and one drawing delay of 340 ms. The script then logged every mouse event it had not sent. The "after" and "in the app" columns are from runs without such events, and there everything was correct. The "before" run was made before this log existed, but its strokes and distances were correct.

## First check by hand, recorded 2026-12-30

**Status: zoom failed.** This was before the wheel zoom was changed. The user tried the canvas in a visible browser:

| Checked           | Result            | Observation                                                                          |
| ----------------- | ----------------- | ------------------------------------------------------------------------------------ |
| Brush             | Pass              | Smooth.                                                                              |
| Eraser            | Working           | White canvas appears where black strokes are erased. This is the expected behaviour. |
| Hand tool         | Pass              | Working correctly.                                                                   |
| Zoom              | **Fail**          | It sometimes jumps suddenly and freezes.                                             |
| Pointer alignment | Not yet confirmed |                                                                                      |

The browser, the screen scaling, the drawing used and the times were not reported. The other steps below were not reported either.

**After this check the wheel zoom was changed**, and the check was repeated (see the next two parts).

## Wheel zoom after the change, automatic, 2026-12-30

Every wheel event used to change the zoom at once, and several events in one picture added up. Now the zoom glides to its target in steps of at most 8% per picture. Largest change in one picture, over all three drawings:

| Wheel                       | Before | After (two runs) |
| --------------------------- | ------ | ---------------- |
| Small steps, 40 pixels each | 6.2%   | 6.2%             |
| Slow notches                | 16.2%  | 8.0%             |
| Fast notches                | 35.0%  | 8.0%             |
| Burst                       | 82.2%  | 8.0%             |

- **Speed:** in the notch and burst runs after the change, no two pictures were more than 34 ms apart. In the small-step runs the slowest was 65.6 ms, once, with 10 layers. With wheel events sent through Chrome's developer tools, there were two gaps of 66.5 ms, also with 10 layers. So short pauses are still possible.
- **Less zoom for a very fast turn:** at most 1.8 times of zoom can be waiting, and the rest of the turn is dropped. The zoom then stops soon after the wheel does.

## Second check by hand, after the change, recorded 2026-12-30

**Status: no jump or freeze was observed.** Tester: the user, in a visible browser.

| Checked                      | Observation                                                       |
| ---------------------------- | ----------------------------------------------------------------- |
| Brush                        | Smooth.                                                           |
| Eraser                       | Working. White canvas appears where black ink is erased.          |
| Hand tool                    | Working correctly.                                                |
| Zoom, 2,000-stroke drawing   | Worked correctly.                                                 |
| Zoom, 10-layer drawing       | Test completed successfully.                                      |
| Pointer alignment after zoom | The line followed the pointer as drawn. No distance was reported. |

The browser, the screen scaling and the times were not reported. Undo and redo, and hiding, showing, locking and moving a layer, were not reported for this check by hand either. A script tested them before the zoom was changed (see above).

## Steps for the check by hand

1. Choose **All 2,000 strokes on the active layer**. Draw several strokes, slowly and fast. The line must stay with the pointer. The times appear under the editor after each stroke.
2. Do the same with the eraser.
3. Zoom in to 400% and out again with the wheel. Move the drawing with the Hand tool, and by holding Space.
4. Undo and redo with the buttons and with Ctrl+Z and Ctrl+Y.
5. Hide, show, lock and move a layer, then draw again.
6. Repeat steps 1 to 3 with **10 layers of 200 strokes**.

Write down the browser, the screen scaling, the times and any lag you can see.

## Results and limits

The numbers are in `results.txt`, and the conclusion is in `docs/decisions.md` under D2.

- All runs with numbers were automatic, and those in `results.txt` had no visible window ("headless"). The checks by hand have observations only, no times.
- The mouse events are made by the page, so the time from the real mouse to the page is not included. The time from the graphics card to the screen is not included either.
- A Premium account can have 20 layers. That was not measured.
- The numbers are for one laptop, one browser and one screen scaling.
