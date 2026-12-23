# Half Ready

A static, browser-local 17-week training tracker for Alexandria Half 2027, including Cherry Blossom Ten Mile. Open `index.html` or publish the repository root to GitHub Pages. No backend, API credentials, or personal Health records are included in the repository.

## Use

- Choose a week or click its chart bars or calendar row. Toggle miles/kilometers; the other unit remains visible.
- Log, edit, and delete runs. Import weekly workout and Health summaries using JSON. Export a complete backup from the run log before clearing browser data or switching devices.
- After a completed week, choose **Review week**, confirm the running data is complete, and record how recovery felt. A conservative suggestion uses actual mileage, longest run and recovery information, while keeping competition dates and distances fixed. **Apply next-week plan** saves the next week's adjustment. Repeat each week.
- Use **Treadmill pace** to convert any speed between 3.0 and 7.0 mph, including 4.8 and 4.9 mph. For easy and long runs, use comfortable conversational effort.

Data is stored in browser local storage. It is not synchronized between browsers. Importing an exported backup merges workouts and reviews with local records. All computations run in the browser without network requests.

## Private Health import format

```json
{
  "schemaVersion": 1,
  "runs": [
    {"id":"example-unique-id","date":"2027-01-02","miles":3,"minutes":40,"type":"Easy run","source":"health"}
  ],
  "weeklyHealth": [
    {"weekStart":"2026-12-28","asOf":"2027-01-03","rhr":60,"hrv":55,"sleep":7.3,"vo2":37,"workoutsComplete":true}
  ]
}
```

Numbers above are illustrative. Use `null` or omit missing values; never use zero for missing data. `weekStart` is a Monday, `date` is the workout's local calendar date, `minutes` is duration in decimal minutes and `miles` is the recorded workout distance. The optional `baseline` object can contain the same metrics and `period` as a label. Optional `fatigue` is `unknown`, `normal` or `high`; `symptoms` is `unknown`, `none` or `pain`. Do not infer subjective ratings from a watch. The tracker checks for duplicate IDs or matching date/distance/duration.

The app is a training planning aid, not a medical evaluation. Do not increase exercise if pain or unusual symptoms persist.
