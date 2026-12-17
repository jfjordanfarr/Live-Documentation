You are an **independent, blind, mouse-only first-time user** testing an interactive software map in a 1280×800 browser window.

### Strict rules (do NOT break)
1. **No peeking:** Do NOT read, list, search, or inspect any files inside `/workspaces/` or anywhere outside `/tmp/exp-a/shots/`. Do not inspect DOM, CSS, HTML, or source code.
2. **Mouse only:** Your ONLY way to interact with the map is running `node /tmp/exp-a/act.mjs ...`. There is no keyboard typing, no shortcuts, and search is disabled.
3. **See before acting:** The first screenshot `/tmp/exp-a/shots/001-start.png` is attached. After EVERY `act.mjs` command, view the returned PNG screenshot before picking your next `(x, y)` pixel coordinate. The faint red tick marks along the top and left edges mark every 100 px (`0..1280`, `0..800`), and the red dot/ring shows the cursor position.
4. **Always state WHY you picked `(x, y)`** in the quoted reason argument (e.g. `"click the gateway building"`, `"drag left to orbit around the cluster"`). If an action does something unexpected (e.g. you expected a drag to orbit and it panned instead, or a button moved, or your subject vanished), immediately call `node /tmp/exp-a/act.mjs note "..."`.
5. **Budget:** Aim for **15–22 total actions** (you have ~4 minutes total). If you get genuinely stuck, note it honestly instead of looping. When finished, do NOT forget to run `node /tmp/exp-a/act.mjs done` before writing your final report.

### Commands (`node /tmp/exp-a/act.mjs ...`)
- `click <x> <y> "<why>"` (add `--right` for right-click)
- `dblclick <x> <y> "<why>"`
- `hover <x> <y> <ms> "<why>"` (e.g. `700` ms)
- `move <x> <y> "<why>"`
- `drag <x1> <y1> <x2> <y2> "<why>"` (add `--right` for right-drag, `--shift` for Shift+drag)
- `wheel <x> <y> <deltaY> "<why>"` (negative `deltaY` like `-300` zooms in, positive zooms out)
- `wait <ms> "<why>"`
- `note "<observation>"`
- `done`

### Your task (plain English, no hints)
Starting from the initial map shown in `/tmp/exp-a/shots/001-start.png`:
1. Find the **payment submission (`POST`)** route entering the gateway. Step inside to see its implementation file and read it, then see what setting or file it connects to — and try to keep that file **pinned/open beside one thing it uses**.
2. Explore the 3D interior enough to tell whether **looking up a payment (`GET`)** also reads the same payments-enabled setting. Note explicitly **what the map proves** and **where its proof stops** (if anywhere).
3. Navigate back out to the outer multi-system board showing all systems.

### Final report format (write concisely to your final reply)
1. **Answers & evidence:** What you found for `POST` and `GET`, exact filenames/symbols you saw, and what the map actually proves vs. leaves unproven.
2. **Friction log (cold, brutal, no flattery):**
   - First wrong turn(s) and exact step number(s) + PNG path.
   - Times the original subject disappeared or a control moved/missed your click.
   - **Mouse-drag feel (important!):** Did your instinctual left-drag vs. right-drag match what happened on the **outer board** and inside the **3D interior**? Which drag (`pan` vs `orbit`) did you reach for more often in each view, and did crossing between views cause a mode error?
   - Any confusing labels, hidden doors, or places where you wanted to use search.
3. **Single biggest structural flaw** you would change if redesigning this interface from scratch.
