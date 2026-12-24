# Half Ready

Browser-local training tracker for Alexandria Half 2027 and Cherry Blossom Ten Mile. Open `index.html` or publish the repository root. No credentials or personal Health records are included in the repository.

## Use

- Select a week, compare planned and automatically matched actual workouts, and switch between miles and kilometers. Actual speed is distance divided by recorded duration, expressed as treadmill-equivalent mph. Workout-window average heart rate is shown only when available.
- Workout review shows total miles, run count, pace, mph, longest run, measured HR coverage, and a comparison to similar-speed historical runs if sufficient data exists.
- At 9 AM and 9 PM Eastern, a local Codex scheduled Health sync merges actual workouts in the same browser. The completed previous week determines a new projection for all future weeks when recovery and workout coverage support it. Previously started weeks, manual overrides, race dates and distances are preserved. Cutback, recovery and taper weeks remain in the calendar. This local job needs the host computer and app running.
- Recovery notes are optional. Backups remain importable/exportable. The input format also supports older backups and weekly sync payloads.

## Private Health sync format

```json
{
  "schemaVersion": 1,
  "healthSync": {
    "kind": "daily",
    "asOf": "2027-01-04",
    "weekStart": "2027-01-04",
    "completedWeekStart": "2026-12-28"
  },
  "runs": [
    {
      "id": "example-unique-id",
      "date": "2027-01-02",
      "miles": 3,
      "minutes": 40,
      "type": "Run",
      "source": "health",
      "avgHeartRate": 140
    }
  ],
  "weeklyHealth": [
    {
      "weekStart": "2026-12-28",
      "asOf": "2027-01-04",
      "rhr": 65,
      "hrv": 45,
      "sleep": 7.3,
      "vo2": 40,
      "workoutsComplete": true,
      "coveredDays": [
        "2026-12-28",
        "2026-12-29",
        "2026-12-30",
        "2026-12-31",
        "2027-01-01",
        "2027-01-02",
        "2027-01-03"
      ]
    },
    {
      "weekStart": "2027-01-04",
      "asOf": "2027-01-04",
      "workoutsComplete": false,
      "coveredDays": []
    }
  ]
}
```

Values are illustrative. Use `null` or omit missing values. `coveredDays` contains completed local dates whose full workout windows were verified. Seven confirmed dates enable a completed-week review; the current week is provisional. Do not infer subjective fatigue or symptoms from the watch. A `baseline` refresh or ordinary JSON backup does not automatically rewrite the plan. Historical workouts are deduplicated. Personal data is processed and saved in the browser, without network requests to publish it.

Training projections are conservative planning aids. Do not increase training while unusual symptoms or injury persist.

## Optional Athlytic data

Run `python3 scripts/normalize_athlytic.py --directory /path/to/private/exports` to scan Athlytic's version 1 JSON exports, including JSON content saved by Shortcuts as `.txt`. Alternatively, supply individual export files as positional arguments. Overlapping dates are merged in order of the actual export timestamp. Keep the source and converted output in private storage outside the repository.

The converter supplies `athlyticDaily` records containing dated recovery, sleep quality, sleep duration and target, exertion and target range, and training-load metrics when present. Each record includes the export's local date, exact `exportedAt` timestamp, and the source's day-completion flag where available. Individual running effort scores are supplied as `athlyticWorkouts` and matched to Health workouts by start time or unique date, distance, and duration. A Health import may supply the precise workout `start` timestamp for matching. Missing scores stay absent.

The dashboard shows the export time and the latest actual date for each metric, including older sleep records when recent sleep is unavailable. Complete weekly reviews use the runner's recent recovery history, repeated above-target exertion, and high load days as conservative planning signals. Recovery scores derived from RHR and HRV are considered alongside the underlying measurements. An ordinary data import preserves past plans.
