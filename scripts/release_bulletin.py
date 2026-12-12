"""Advance a checked-in release marker to prompt a Git-connected site rebuild."""
from datetime import date, datetime
import json
from pathlib import Path
from zoneinfo import ZoneInfo

ARTICLES = Path(__file__).resolve().parents[1] / "articles"
HALIFAX = ZoneInfo("America/Halifax")


def advance(folder=ARTICLES, today=None):
    today = today or datetime.now(HALIFAX).date()
    marker = folder / "released-through.txt"
    previous = date.fromisoformat(marker.read_text().strip())
    schedule = folder / "schedule.json"
    if not schedule.exists():
        return False
    dates = [date.fromisoformat(item["date"]) for item in json.loads(schedule.read_text())]
    due = max((day for day in dates if day <= today), default=previous)
    if due > previous:
        marker.write_text(due.isoformat() + "\n")
        return True
    return False


if __name__ == "__main__":
    print("Release is due" if advance() else "No new stories due")
