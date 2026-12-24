#!/usr/bin/env python3
"""Convert Athlytic v1 JSON exports into Half Ready's browser-local import format."""

import argparse
import datetime as dt
import json
import math
import sys
from pathlib import Path


def number(value, low, high):
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        if math.isfinite(value) and low <= value <= high:
            return value
    return None


def date_string(value):
    try:
        return dt.date.fromisoformat(value).isoformat()
    except (ValueError, TypeError):
        return None


def section(day, key):
    value = day.get(key)
    return value if isinstance(value, dict) else {}


def normalize_export(export):
    if (
        not isinstance(export, dict)
        or export.get("source") != "Athlytic"
        or export.get("schema_version") != 1
    ):
        raise ValueError("Expected an Athlytic schema_version 1 export.")
    if not isinstance(export.get("days"), list):
        raise ValueError("Athlytic export is missing its days array.")
    generated = dt.datetime.fromisoformat(
        export["generated_at"].replace("Z", "+00:00")
    )
    if generated.tzinfo is None:
        raise ValueError("The export timestamp needs a time zone.")
    as_of = generated.date().isoformat()
    exported_at = generated.isoformat()
    days, workouts = [], []
    for day in export["days"]:
        date = date_string(day.get("date"))
        if date is None or date > as_of:
            continue
        recovery = section(day, "recovery")
        sleep = section(day, "sleep")
        exertion = section(day, "exertion")
        load = section(day, "training_load")
        record = {"date": date, "asOf": as_of, "exportedAt": exported_at}
        if isinstance(day.get("day_ended"), bool):
            record["dayEnded"] = day["day_ended"]
        fields = {
            "recoveryPct": number(recovery.get("score"), 0, 100),
            "sleepQualityPct": number(sleep.get("quality_score"), 0, 100),
            "sleepPerformancePct": number(sleep.get("performance_pct"), 0, 100),
            "exertion": number(exertion.get("score"), 0, 10),
            "targetExertionMin": number(exertion.get("target_min"), 0, 10),
            "targetExertionMax": number(exertion.get("target_max"), 0, 10),
            "trainingLoadRatio": number(load.get("ratio"), 0, 100),
            "shortTermLoad": number(load.get("short_term"), 0, 100000),
            "longTermLoad": number(load.get("long_term"), 0, 100000),
            "dailyTrimp": number(load.get("daily_trimp"), 0, 100000),
        }
        for key, source in (
            ("sleepHours", "asleep_min"),
            ("sleepTargetHours", "target_min"),
        ):
            minutes = number(sleep.get(source), 0, 1440)
            if minutes is not None:
                fields[key] = round(minutes / 60, 3)
        rating = load.get("rating")
        if isinstance(rating, str) and rating:
            fields["trainingLoadRating"] = rating[:60]
        record.update({key: val for key, val in fields.items() if val is not None})
        metadata = ("date", "asOf", "exportedAt", "dayEnded")
        if any(key not in metadata for key in record):
            days.append(record)
        for workout in day.get("workouts", []):
            if str(workout.get("type", "")).lower() != "running":
                continue
            effort = number(workout.get("effort"), 0, 10)
            duration = number(workout.get("duration_min"), 0.1, 1440)
            distance = number(workout.get("distance"), 0.001, 160)
            unit = workout.get("distance_unit")
            start = workout.get("start")
            if (
                effort is None
                or duration is None
                or distance is None
                or unit not in ("mi", "km")
                or not isinstance(start, str)
            ):
                continue
            try:
                started = dt.datetime.fromisoformat(start.replace("Z", "+00:00"))
            except ValueError:
                continue
            if started.date().isoformat() != date:
                continue
            workouts.append({
                "date": date,
                "asOf": as_of,
                "exportedAt": exported_at,
                "start": start,
                "miles": round(distance / 1.609344 if unit == "km" else distance, 5),
                "minutes": duration,
                "effort": effort,
            })
    return generated, days, workouts


def read_export(path):
    return normalize_export(json.loads(path.read_text(encoding="utf-8-sig")))


def directory_exports(directory):
    exports = []
    for path in directory.iterdir():
        if (
            path.suffix.lower() not in (".json", ".txt")
            or path.is_symlink()
            or not path.is_file()
        ):
            continue
        try:
            exports.append(read_export(path))
        except (OSError, ValueError, TypeError, KeyError, AttributeError):
            print(
                f"Skipped unreadable or unsupported export: {path.name}",
                file=sys.stderr,
            )
    if not exports:
        raise ValueError("No readable Athlytic v1 exports in the specified folder.")
    return exports


def merge_exports(exports):
    days, workouts = {}, {}
    for _, incoming_days, incoming_workouts in sorted(
        exports, key=lambda export: export[0]
    ):
        for record in incoming_days:
            previous = days.get(record["date"], {})
            days[record["date"]] = {**previous, **record}
            if previous.get("dayEnded") is True:
                days[record["date"]]["dayEnded"] = True
        for workout in incoming_workouts:
            workouts[workout["start"]] = workout
    return {
        "schemaVersion": 1,
        "athlyticDaily": sorted(days.values(), key=lambda row: row["date"]),
        "athlyticWorkouts": sorted(workouts.values(), key=lambda row: row["start"]),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("exports", nargs="*", type=Path)
    parser.add_argument(
        "--directory", type=Path, help="Scan JSON and text exports in a private folder"
    )
    args = parser.parse_args()
    if bool(args.exports) == bool(args.directory):
        parser.error("Supply export files or --directory, but not both.")
    try:
        exports = (
            directory_exports(args.directory)
            if args.directory
            else [read_export(path) for path in args.exports]
        )
        result = merge_exports(exports)
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as error:
        parser.exit(1, f"Athlytic import failed: {error}\n")
    print(json.dumps(result, ensure_ascii=False, allow_nan=False))


if __name__ == "__main__":
    main()
