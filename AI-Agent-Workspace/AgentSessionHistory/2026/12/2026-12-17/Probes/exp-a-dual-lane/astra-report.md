## 1. Answers & evidence

| Route | Implementation | What I found |
|---|---|---|
| `POST api/payments` | `Gateway/Controllers/PaymentsController.cs` → `Post`, line 15 | Accepts `PaymentRequest`. The graph connects it to `Workload` and `Environment`. |
| `GET api/payments/{paymentId}` | Same file → `Get`, line 24 | The graph also highlights connections to `Workload` and `Environment`. |

Both properties belong to `Gateway/GatewaySettings.cs`, which connects to `Gateway/Web.config` settings `Gateway.Workload` and `Gateway.Environment`.

**Where proof stops:** I found no explicit payments-enabled setting. I cannot establish that either method reads such a flag. The inspector exposed signatures, documentation and dependencies, but I couldn't access the actual method bodies. Shared configuration dependencies alone don't prove identical runtime checks.

I successfully pinned `PaymentsController.cs` alongside `Environment` (step 18) and returned to the outer board with all seven systems visible and both pins retained (step 24).

## 2. Friction log

All PNG paths below are under `/tmp/exp-a/shots/`.

| Step | PNG | Problem |
|---|---|---|
| 4 | `004-hover.png` | First inlet was GET. The two tiny blue squares are visually indistinguishable. |
| 6 | `006-click.png` | “Open Post in Local Map” landed in a 2D graph. I expected the implementation or interior. |
| 7–8 | `007-click.png`, `008-wait.png` | The toolbar shifted during transition. POST, GET and their visible dependencies disappeared, leaving a solitary file sphere. |
| 9 | `009-click.png` | Clicking the file unexpectedly cleared the existing pin. |
| 12 | `012-click.png` | Inspect moved the subject and exposed metadata. Still no readable method bodies. |
| 14 | `014-drag-left-pan.png` | Intended to pan left. The scene rotated and pushed the controller underneath the inspector. |
| 17 | `017-click.png` | The floating pin moved before my click landed. I clicked empty space. |
| 20 | `020-click.png` | The view switch moved again during transition. |

**Mouse-drag feel**

- **Outer board:** Left-drag panned and right-drag orbited, matching my expectations. I used each once.
- **3D interior:** Left-drag visibly orbited. Right-drag recovered the pan. I wanted to pan both times. Crossing views caused a definite mode error.
- The moving camera compounded the problem because controls were attached to moving objects.

**Hidden doors:** Reading a file required selecting a sphere, opening an ellipsis menu, then choosing Inspect. The diamond for returning home was also guesswork. I wanted search most when trying to locate the payments-enabled setting.

## 3. Single biggest structural flaw

**The interface loses the user's subject when changing representations.**

I entered through a specific POST route. The 3D view reduced that question to a file sphere, and I had to reconstruct the method-level evidence elsewhere.

I would redesign around a persistent route-and-source inspector that keeps the selected method, readable implementation, dependency evidence and pinned comparison visible across every view. The camera should be independent of that investigation.

**Test completed:** 22 actions, mouse only, `done` recorded.