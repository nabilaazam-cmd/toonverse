# Canvas test checklist (Task 119, 6.23)

A checklist for testing the canvas editor by hand, before the panels of Phase 7 are built on it.

**Status: tested by hand. 30 PASS, 0 FAIL. B11 passes with the touchpad setting in L7.**

How to use it:

1. Fill in section C.
2. Follow the steps in sections A and B. Start each test with an empty drawing, unless its steps say otherwise: reload the page, then open the Draw step or the sandbox again.
3. Write the outcome beside the same test number in section D. An empty result means "not run".
4. Before you mark a test as FAIL, check section E for a known limitation.

Unless a test says otherwise, use the Draw step of an episode. The sandbox shows the same editor.

## A. Required Task 119 tests

### Tools

| ID | Test | Steps |
|---|---|---|
| A1 | Brush | Draw a slow curve and a fast zigzag. Click once without moving. |
| A2 | Eraser | Draw a thick line on Layer 1. Add a layer and draw a line in another colour across the first one. Choose Eraser, set Opacity to 100% and erase where the lines cross. Undo once. |
| A3 | Hand | Draw a line. Choose Hand and drag the drawing. Choose Brush and draw again. |

### Undo and redo

| ID | Test | Steps |
|---|---|---|
| A4 | 50 undos | Draw 51 short, separate lines in rows of 10, so that they are easy to count. Press Undo 50 times. Press it once more. |
| A5 | 50 redos | Straight after A4, press Redo 50 times. Press it once more. |

### Hidden and locked layers

| ID | Test | Steps |
|---|---|---|
| A6 | Hidden layer | Draw a line on Layer 1. Press Hide on Layer 1. Try to draw with Brush, then with Eraser. Press Show. |
| A7 | Locked layer | Draw a line on Layer 1. Press Lock on Layer 1. Try to draw with Brush, then with Eraser. Press Unlock and draw a line. |

### Zoom and pan

| ID | Test | Steps |
|---|---|---|
| A8 | Zoom with the wheel | Draw a small mark. Put the pointer on it and turn the wheel up until the zoom stops, then down until it stops. |
| A9 | Zoom buttons and Fit | Press + until it is greyed out, then − until it is greyed out. Press Fit. |
| A10 | Pan | Zoom in. Drag with Hand in every direction, also until the panel is out of view. Press Fit. |
| A11 | Drawing after zoom and pan | Zoom to 200% or more and pan. Draw a line and watch where it appears. Press Fit. Repeat at 50% or less. |

### Layer order

| ID | Test | Steps |
|---|---|---|
| A12 | Reorder layers | Draw a thick red line on Layer 1. Add a layer and draw a thick blue line across it. With Layer 2 selected, press Move down, then Move up. Press Undo twice, then Redo twice. |

## B. Additional canvas coverage

### Brush settings and colours

| ID | Test | Steps |
|---|---|---|
| B1 | Brush size | Draw one line each at 1, 4, 30 and 100 px. |
| B2 | Brush opacity | Draw a black line at 100%. Draw red lines across it at 100%, 50% and 1%. |
| B3 | Colour picker | Draw with three presets. Open the Colour field, choose another colour in the browser's own colour window and draw. |
| B4 | Recent colours | Draw one line in each of 9 colours. Choose a tenth colour without drawing. Then choose a colour from Recent and draw. |

### Layers

| ID | Test | Steps |
|---|---|---|
| B5 | Add a layer | Press + Add layer. Draw a line. Press Undo twice. |
| B6 | Rename a layer | Press Rename, type a name and press Enter. Rename again, but press Escape. Rename again, but clear the name and press Enter. |
| B7 | Delete a layer | Add two layers and draw on the top one. Press Delete and cancel. Press Delete and confirm. Undo. Delete an empty layer. Delete until one layer is left. |
| B8 | Free layer limit | Add layers until there are 10. Try to add another. Delete one and add one again. |

### Keyboard

| ID | Test | Steps |
|---|---|---|
| B9 | Undo and redo keys | Draw three lines. Use Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z. |
| B10 | Keys while typing or in a dialog | Draw a line. Press Rename, type some letters and press Ctrl+Z. Press Escape. Press Delete on a layer with drawings, and press Ctrl+Z while the question is open. (Add a second layer first, so that Delete is available.) |
| B11 | Hold Space to pan | With Brush selected and the pointer over the canvas, hold Space and drag. Release Space and draw. Repeat with Eraser. |
| B12 | Space during a stroke, and off the canvas | Hold Space in the middle of a stroke, keep drawing and release the mouse button. Then use Tab to focus the Eraser button, move the pointer off the canvas and press Space. |

### Draw step

| ID | Test | Steps |
|---|---|---|
| B13 | Visit Notes and return | In an episode, draw on two layers. Open "1. Notes", then "2. Draw". |
| B14 | Another episode | Draw in one episode. Go back to the Dashboard and open the Draw step of another episode. |

### Sandbox

Visitor: not logged in. Guest: pressed "Continue as guest" on the Log in page.

| ID | Test | Steps |
|---|---|---|
| B15 | Visitor | Log out. On Discover, press "Try the canvas (sandbox)". Use Brush, Eraser and Hand. |
| B16 | Guest | On the Log in page, press "Continue as guest". On Discover, press "Try the canvas (sandbox)". Use Brush, Eraser and Hand. |
| B17 | Logged-in user | Log in. On Discover, press "Try the canvas (sandbox)". Use Brush, Eraser and Hand. |
| B18 | Nothing is saved | As each of the three users: draw in the sandbox, go to Discover through the header and open the sandbox again. As a visitor and as a logged-in user, also draw and reload the page. |

## C. Test environment

| Field | Value |
|---|---|
| Tester name | Khadija Gulzar |
| Test date | 2026-12-31; 2027-01-01 (A1–A5, and B15–B18 retests); 2027-01-02 (A6–A12, B1–B8 and B13, and B2 retest) |
| Commit tested | `656662212b0f4b1825e59d5125d222505ca4c224` |
| Browser and version | Google Chrome 159.0.8154.113 (Official Build, 64-bit) |
| Operating system | Windows 11 (B11); not recorded for the other tests |
| Device | Laptop (B11); not recorded for the other tests |
| Viewport (width × height) | 725 × 585 px |
| Display scaling | 150% |
| Mouse, trackpad, pen or finger | B11, Space pan: laptop touchpad at Medium sensitivity failed; laptop touchpad at Most sensitive passed with Brush and Eraser; USB mouse with touchpad sensitivity at Medium passed, and Brush drew normally after Space was released. B12: USB mouse. B1–B8 and B13: touchpad. A8: mouse wheel. Input devices for the other tests were not recorded. |
| Mock mode (on / off) | On |

Setup, from the project folder:

1. Run `npm install`.
2. Turn mock mode on: put `VITE_USE_MOCKS=true` in `client/.env.local`. Git ignores this file.
3. Run `npm run dev -w client` and open http://localhost:5173.

Account state for each test:

| Tests | Account state |
|---|---|
| A1–A12, B1–B14 | Logged in with the mock account `ayesha@example.com` / `demo-password-1` (free plan). On the Dashboard, open an episode and choose "2. Draw". |
| B15 | Visitor |
| B16 | Guest. Reloading the page or typing an address ends guest mode, so use the links in the app. |
| B17 | Logged in with the same mock account |
| B18 | All three, one after the other |

## D. Results

Result is **PASS**, **FAIL** or **BLOCKED** (the test could not be run; say why in the notes). **NOT TESTED** means that the test was not run.

### Required tests

| ID | Expected result | Actual result | Result | Bug or notes |
|---|---|---|---|---|
| A1 | The line follows the pointer, is smooth and has round ends. One click makes a dot. | The Brush curve and zigzag followed the pointer smoothly. A single click made a dot. The line has round ends. | PASS | |
| A2 | The line on Layer 2 is erased where the eraser went. The line on Layer 1 stays whole. One undo brings the erased part back. | Erasing on Layer 2 removed part of the blue line, and the red line on Layer 1 stayed intact. Undo brought the erased blue part back. | PASS | |
| A3 | The drawing moves with the pointer and no line is added. The zoom stays the same. Brush draws again afterwards. | Hand moved the existing drawing. No new line was added, and the zoom stayed the same. After panning with Hand, selecting Brush allows drawing again. | PASS | |
| A4 | Each undo removes the newest line. After 50 undos only the first line is left and Undo is greyed out. The 51st press does nothing. | Exactly 51 separate lines were drawn. 50 undos removed lines newest first, and only the first line drawn remained. Undo was then greyed out. After 50 Undo actions, the first line remained on the canvas. Further Undo did not remove it. | PASS | |
| A5 | Each redo brings back one line, in the order they were drawn. After 50 redos all 51 lines are back and Redo is greyed out. The 51st press does nothing. | Straight after A4, without reloading or drawing, 50 redos brought the lines back in the order they were drawn. All 51 lines were there again, and Redo was greyed out. After 50 Redo actions, all 51 lines were restored. Pressing Redo once more after it was greyed out made no change; all 51 lines remained. | PASS | |
| A6 | Nothing is drawn or erased. The layers panel says "Layer 1 is hidden. Show it to draw on it." After Show, the first line is unchanged and nothing was added. | With Layer 1 hidden, Brush drew nothing and Eraser erased nothing. The expected hidden-layer message appeared. After Show, the original line was unchanged. | PASS | |
| A7 | The first line stays visible and nothing is drawn or erased. The panel says "Layer 1 is locked. Unlock it to draw on it." After Unlock, drawing works. | With Layer 1 locked, Brush drew nothing and Eraser erased nothing. The expected locked-layer message appeared. After Unlock, a new line could be drawn. | PASS | |
| A8 | The zoom moves smoothly between 25% and 400% and stops there. The mark stays under the pointer. The page does not scroll. | The mouse wheel zoomed up to 400% and back down to 25%. The mark stayed under the pointer, and the page did not scroll. Zooming with the mouse wheel was smooth. At 400% and 25% zoom, the mark stayed under the pointer. The webpage did not scroll during wheel zoom. | PASS | |
| A9 | The percentage goes through 25, 50, 75, 100, 150, 200, 300 and 400, and the buttons are greyed out at the ends. Fit shows the whole panel, in the middle and at 100% at most. | The zoom levels were 25, 50, 75, 100, 150, 200, 300 and 400. Fit showed the whole panel again. At minimum zoom, Zoom Out is disabled. At maximum zoom, Zoom In is disabled. Fit placed the panel in the centre. After pressing Fit, the zoom percentage was 31%. | PASS | |
| A10 | The panel follows the pointer without a limit and the zoom stays the same. Fit brings the whole panel back. | At 150%, Hand moved the panel completely out of view, and the zoom did not change. Fit brought the whole panel back. Using Hand moved the panel without changing the zoom. | PASS | |
| A11 | The line appears exactly under the pointer at every zoom. After Fit it is still at the same place in the drawing. | At 200%, and again at 50% or less, a new line was drawn touching one end of a reference line. After Fit, both lines still touched the correct ends. At both 200% and 50% zoom, the line appeared directly under the pointer while drawing. | PASS | |
| A12 | At first blue covers red. After Move down, red covers blue, and the list shows Layer 1 above Layer 2. After Move up, blue is on top again. Layer 2 stays selected through both moves. Each undo or redo changes one move. | At first blue was above red. Move down put red above blue, and Move up put blue on top again. Two undos and two redos each changed the layer order as expected. Layer 2 stayed selected. Move down placed the red layer above the blue layer. Move up restored the blue layer above the red layer. The layer list showed the red Layer 1 above the blue Layer 2 after Move down, and Layer 2 above Layer 1 again after Move up. | PASS | |

### Additional tests

| ID | Expected result | Actual result | Result | Bug or notes |
|---|---|---|---|---|
| B1 | Each line has the chosen thickness, and earlier lines do not change. The number beside the slider is right. | The slider values 1, 4, 30 and 100 px were correct. The line thickness changed with the size, and earlier lines did not change. | PASS | |
| B2 | The black line is covered at 100%, shows through at 50% and is almost unchanged at 1%. Earlier lines do not change. | At 100%, the red line completely covered the black line. At 50%, the black line was visible through the red. At 1%, a faint red line was visible when inspected carefully. Earlier red lines stayed red when the opacity changed. | PASS | |
| B3 | Each line has the chosen colour, also the one from the browser's colour window. The chosen preset is marked. | The Red, Green, Blue and custom colour lines had the chosen colours. The selected preset had a dark ring. | PASS | |
| B4 | Recent shows the 8 newest colours that were drawn with, newest first. The tenth colour is not added. A colour used again moves to the front and appears once. | Recent showed Blue, Green, Yellow, Orange, Red, Light skin, Brown and Grey. Purple, chosen without drawing, was not added. Choosing Red from Recent and drawing moved it to the front, and it appeared once. | PASS | |
| B5 | The new layer is on top and selected, and the line goes on it. The first undo removes the line, the second one the layer. | Layer 2 appeared at the top and was selected. The first undo removed the line, the second one Layer 2. Redo brought both back. Hiding Layer 2 hid its line. | PASS | |
| B6 | Enter saves the name. Escape and an empty name keep the old name. | The name Sketch was saved. Escape after typing Test kept Sketch. Clearing the name and pressing Enter also kept Sketch. | PASS | |
| B7 | A layer with drawings asks first. Cancel changes nothing. Undo brings the layer and its drawing back. An empty layer is deleted without a question. The last layer cannot be deleted, and the panel says why. | Cancel changed nothing. Confirming deleted Layer 3 and its line, and Undo brought both back. The empty Layers 2 and 1 were deleted. The last layer could not be deleted: Delete was greyed out and the expected message appeared. The empty layers were deleted without a confirmation question. | PASS | |
| B8 | At 10 layers, + Add layer is greyed out and the panel says "Free accounts can use 10 layers. Premium: 20." No eleventh layer is added. After a delete, one can be added again. | At 10 layers, + Add layer was greyed out and the message with "Premium: 20" appeared. No eleventh layer was added. After one layer was deleted, another could be added. | PASS | |
| B9 | Ctrl+Z undoes. Ctrl+Y and Ctrl+Shift+Z both redo. | Ctrl+Z undid the previous action, and Ctrl+Y redid it. Ctrl+Shift+Z also worked. | PASS | |
| B10 | The drawing does not change in either case. In the name field, Ctrl+Z only changes the text. | Rename: Ctrl+Z with the name field open did not affect the drawing, and both lines stayed visible. Escape cancelled the rename, and the layer was still called Layer 2. Delete: pressing Delete on Layer 2, which had a drawing, opened the question. Pressing Ctrl+Z twice did not close it or remove the red line. Cancel kept the layers and drawings. After that, Ctrl+Z removed the red line. | PASS | |
| B11 | Hand is shown as selected while Space is held, the drawing moves and nothing is drawn. After release, the earlier tool is selected and works. | With Windows 11 touchpad sensitivity at Most sensitive, tested with Brush and with Eraser: holding Space activated Hand, dragging with the touchpad moved the canvas, nothing was drawn or erased by accident, and releasing Space restored the earlier tool. At Medium, holding Space activated Hand, but dragging did not move the canvas. Hand selected by its button worked at Medium. | PASS | The team accepted Most sensitive as the required setting. Known limitation: L7 and #145. Root cause not fully proven. With a USB mouse and touchpad sensitivity at Medium, holding Space and dragging moved the canvas, and Brush drew normally after Space was released. No code changed. |
| B12 | The stroke ends normally and the view does not move. With the pointer off the canvas, Space presses the Eraser button. | With a USB mouse, pressing and holding Space during a Brush stroke did not interrupt the line or move the canvas. Brush stayed selected and Hand was not activated. With the pointer over the focused Eraser button, off the canvas, pressing and releasing Space selected Eraser. Eraser stayed selected and the canvas did not move. | PASS | |
| B13 | The drawing and its layers are the same as before. Undo and Redo are greyed out, because the history starts afresh. | Both lines and both layers were still there after going to Notes and back to Draw without reloading. Undo and Redo were greyed out. | PASS | |
| B14 | The other episode starts with an empty drawing. | Another episode was opened and its canvas was blank. | PASS | |
| B15 | The page opens without a login. The notice "Sandbox: your drawing is not saved. It is lost when you leave this page." is shown with a "Register to save" link to the Register page. There is no guest banner. All three tools work. | A screenshot confirmed that the sandbox notice and the "Register to save" link were visible, with no guest banner. "Register to save" opened the Register page. Brush drew a line, Eraser erased the middle part of it, and dragging with Hand moved the canvas. | PASS | |
| B16 | As B15, except that the guest banner "You are browsing as a guest. Your work is not saved." is shown. | The sandbox notice, the "Register to save" link and the guest banner were visible. Brush drew, Eraser erased the line, and Hand moved the canvas. | PASS | |
| B17 | The same notice without a "Register to save" link, and no guest banner. All three tools work. | A screenshot confirmed that the sandbox notice was visible, and that "Register to save" and the guest banner were hidden. "Log out" was shown in the header. Brush, Eraser and Hand all worked. | PASS | |
| B18 | The canvas is empty again and Undo is greyed out. There is no Save button and no offer to restore a drawing. | Discover and back: as a visitor, as a guest and as a logged-in user, the canvas was empty after going to Discover and opening the sandbox again. Undo and Redo were greyed out, and no option to restore the drawing appeared. Save button: none was shown to any of the three users. Reload: as a visitor and as a logged-in user, the canvas was empty after drawing and pressing Ctrl+R. The logged-in user stayed logged in. | PASS | |

## E. Accepted limitations

These are not failed tests. Mark a test as FAIL only when it goes beyond what is written here.

### Decided or approved

| ID | Limitation | Source |
|---|---|---|
| L1 | Sandbox drawings are never saved or recovered. Leaving or reloading the page loses them. | `docs/decisions.md`, D1 |
| L2 | The drawing of the Draw step is only in memory. Leaving the episode or reloading the page loses it until Phase 8 adds saving, and no message says so. | Task 117 record, approved decisions |
| L3 | Undo and redo start afresh each time the Draw step opens. | Task 117 record, approved decisions |
| L4 | The tool column and the phone bottom sheets of wireframe 06 are not built in the sandbox. | Task 118 record, approved decisions |
| L5 | A very fast turn of the wheel zooms less than the turn itself, because the zoom moves in small steps. | `docs/decisions.md`, D2 (Task 6.20) |
| L6 | A layer's opacity would apply to each stroke and not to the whole layer. The editor has no control for layer opacity yet, so this cannot be seen now. | `docs/decisions.md`, D2 (Task 6.20) |
| L7 | On the tested Windows 11 laptop, dragging with the touchpad while holding Space did not pan at Medium touchpad sensitivity. It works at Most sensitive, which the team accepted as the required setting. Hand in the toolbar also worked at Medium, and so did holding Space and dragging with a USB mouse. | Approval reported during Task 119; approver: Shumail. Test results: GitHub Issue #145 |

### Recorded, but no decision found

These are written down as known limitations in the task records (`docs/tasks/ALLOCATION.md` or the task's own file). No separate decision to accept them was found. If one appears during a test, write it in the notes and ask the team.

| ID | Limitation | Source |
|---|---|---|
| R1 | Undo during an unfinished stroke undoes the earlier change. Finishing the stroke then clears redo. | Task 111 |
| R2 | Pressing the Undo button while renaming a layer saves the new name and then undoes it. | Task 111 |
| R3 | Mac Cmd shortcuts and non-Latin keyboard layouts are not supported. | Task 111 |
| R4 | Undoing an added layer makes the top layer active, even if another one was active before. | Task 109 |
| R5 | Resizing the window after zooming or panning can leave the panel partly or fully out of view. Fit brings it back. | Tasks 112 and 113 |
| R6 | If the page moves during a stroke, the position is corrected only at the next press. | Task 114 |
| R7 | With 10 layers, zooming can pause for up to about 66 ms. | Task 116 |
| R8 | Everyone has the free layer limit, and only the browser checks it, until the premium tasks are done. | Task 110 |
| R9 | Recent colours are lost when the page is reloaded. | Task 108 |
| R10 | Leaving the sandbox asks no question first. The notice is the only warning. | Task 118 |

### Not built yet

Do not test these here: saving, the save status and Ctrl+S (Phase 8), and two-finger pan and pinch zoom (Task 280).
