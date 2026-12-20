# Who owns this recommendation?

A small static teaching demo. An AI system suggests rerouting a flight, and you
compare what a controller receives when the suggestion is opaque versus
accountable. It was inspired by news that controllers said recommendations
arrived without a clear owner or reason.

**Demo data only.** The flights, weather zone, roles and reasons are invented.
This is not real aviation data, not a model of real air traffic control, and not
a safety tool. No AI model runs; the "recommendation" is a few lines of
JavaScript.

## Run it

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. No build step or dependencies.

## Use it

Press **Run scenario**, then switch between the two modes.

| | Opaque | Accountable |
|---|---|---|
| Card | "Reroute suggested" only | Adds owner role, reason, weather check, expiry countdown, reject button |
| Suggested path | Top-ranked candidate, unchecked; crosses the weather zone | First candidate that passes the weather check |
| Extra clarification steps | 4 (owner, reason, weather, who can cancel) | 0 |

The flight and destination are the same in both modes, but **the path differs**.
The difference comes from running a weather check before showing the
suggestion, not from adding labels to the card. Naming an owner would not by
itself make a path safe.

## How the numbers are computed

All in `app.js`:

- **Weather crossing:** distance from the zone's centre to each path segment,
  compared with the zone radius.
- **Extra steps:** the number of the four fields missing from the current
  recommendation.
- **Added distance:** suggested path length against the remaining current route.
- **Expiry:** a 5-minute countdown from the end of the run. The reject button is
  disabled once it runs out.

A "step" is one item on the checklist. It does not measure time or workload.

## Screenshots

Opaque mode: the card says only "Reroute suggested" and leaves 4 extra clarification steps. Demo data only.

![Opaque recommendation mode with 4 extra clarification steps and a weather warning](screenshot-opaque.png)

Accountable mode: owner, reason, weather check, expiry and reject path are shown, and extra steps drop to 0. Demo data only.

![Accountable recommendation mode with owner, reason, weather check and 0 extra steps](screenshot-accountable.png)
