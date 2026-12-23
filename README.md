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

The local Health task may normalize the user's private Athlytic export into `athlyticDaily` records. Each record has a local `date`, optional `asOf`, and any verified numeric values: `recoveryPct` and `sleepQualityPct` (0–100), `sleepHours` (hours), `exertion`, `targetExertionMin`, and `targetExertionMax` (0–10). Missing scores must be omitted rather than filled with zero. Athlytic scores are attributed separately and appear only once actual records are imported. The comparison uses the runner's recent individual history and treats sustained changes and repeated above-target exertion as reasons to be conservative; derived scores are not counted as additional independent raw RHR/HRV measurements. An ordinary data import does not modify past plans.
