"""Rebuild the game's reviewed cards from two pinned CoolCode collections.

Use --check to verify the saved deck. Optional --freenet and --hub paths read
the pinned objects from local Git repositories. Ordinary site builds are offline.
"""
import argparse
import ast
import csv
import datetime
import io
import json
import subprocess
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

FREE = ("freenet-echo", "097d148a2a0806bb15bbccd3c245fc15d4c979f5")
HUB = ("jsdyer.github.io", "1ae53d025d5decce9f3411f555f9da7f31137795")
OUT = Path(__file__).resolve().parents[1] / "standalone-games/yesterdays-internet/web/records.mjs"

# Editorial clues describe the specific thing being dated. Source titles, URLs
# and dates are pulled from the collection records below.
BOARDS = [
    ("forum-80", "1985-07", "Vancouver", "Forum-80",
     "Forum-80 appears in print", "A modem owner in Vancouver can find this bulletin board in 80 Micro’s printed directory.",
     "The magazine lists Forum-80 under British Columbia’s 604 area code. The date belongs to the magazine issue."),
    ("spyders-web", "1992-03", "Lower Mainland", "Spyder's Web",
     "An Amiga board called Spyder’s Web", "The Computer Paper lists this board for callers in B.C.’s Lower Mainland.",
     "On printed page 61 the board’s entry is marked AMI. The issue date identifies the listing, not when the board opened."),
]

MILESTONES = [
    ("ottawa-project", "ottawa", "1991-11", "Ottawa’s FreeNet project begins",
     "At Carleton, two people from the journalism school bring an idea from Cleveland to the university’s computing director.",
     "National Capital FreeNet’s project history dates that approach to November 1991. The public opening came later.",
     "National Capital FreeNet project history"),
    ("ottawa-opens", "ottawa", "1993-02-01", "Ottawa opens its FreeNet to the public",
     "The National Capital FreeNet holds its formal opening at the Ottawa–Carleton regional headquarters.",
     "The network’s own history gives the date and venue of its public opening.",
     "National Capital FreeNet project history"),
    ("chebucto-opens", "halifax", "1994-06-16", "Halifax opens Chebucto to the public",
     "The community network that began on a borrowed Sun computer opens its doors to the public.",
     "Chebucto distinguishes its public opening from its earlier start as a network host.",
     "Chebucto Community Net history"),
    ("victoria-directory", "victoria", "1995-05-06", "Victoria’s Gopher address makes the directory",
     "A national community-network directory gives Victoria Free-Net’s modem, Telnet, Gopher and web addresses.",
     "This is the directory’s update date. Its Victoria entry says the network was already operating.",
     "Canadian Community Networks Directory"),
    ("calgary-cable", "shaw", "1996-11-12", "Shaw launches high-speed internet in Calgary",
     "Shaw dates the start of its high-speed service to a launch in Calgary.",
     "A later company filing identifies the city and day of the launch.",
     "Shaw filing with the SEC"),
    ("at-home-hearing", "shaw", "1998-11-24", "Shaw @Home gets explained at a hearing",
     "A witness tells the CRTC why the same @Home network carries different cable-company names.",
     "Paragraph 1093 of the hearing transcript uses both Rogers @Home and Shaw @Home as examples. This is the testimony date.",
     "CRTC hearing transcript, paragraph 1093"),
    ("sympatico-msn", "sympatico", "2004-06-09", "Sympatico and MSN share a front door",
     "Bell and Microsoft combine the Canadian MSN and Sympatico portals at Sympatico.MSN.ca.",
     "BCE’s annual filing dates the portal launch in its account of Bell Canada’s activities.",
     "BCE annual filing with the SEC"),
]

# Date is the publication of the issue of The Daily. The survey period and its
# population are stated separately so a statistic is never mistaken for an event.
RELEASES = [
    ("regular-user", "2001-07-26", 2, "regular Internet", None,
     "A regular internet user in half of households", "Statistics Canada reports that 51% of surveyed households had someone regularly online.",
     "The survey covered the ten provinces in 2000 and counted regular use from any location, including work, school and home."),
    ("broadband-gap", "2003-09-23", 5, "Atlantic provinces", None,
     "Broadband’s east–west gap in print", "A federal study puts broadband at 61% in B.C. and 39% in the Atlantic provinces among households regularly online from home.",
     "The broadband study reports on 1999–2002. September 23, 2003 is the date Statistics Canada published these findings."),
    ("adult-surfers", "2006-08-15", 5, None, "internet-use-2005",
     "The survey counts 16.8 million adult internet users", "Statistics Canada publishes an estimate of how many adults used the internet for personal reasons.",
     "The 2005 survey estimated 68% of Canadians aged 18 or older had used the internet for personal reasons in the previous twelve months. It excluded the territories."),
    ("young-old", "2008-06-12", 4, None, "internet-use-2007",
     "A survey puts internet use at 96% for ages 16–24", "A survey release compares Canadians aged 16–24 with those aged 65 and older.",
     "For 2007, Statistics Canada reported personal internet use by 96% of the younger group and 29% of the older group. The result appeared the following June."),
    ("online-orders", "2010-09-27", 2, None, "online-shopping-2009",
     "A $15.1-billion online shopping bill", "A Statistics Canada release tallies the value of goods and services Canadians ordered online.",
     "The orders were placed in 2009, including online orders paid for offline. The date shown is when the results were published."),
]


def load(repo, file, checkout):
    name, rev = repo
    if checkout:
        return subprocess.check_output(["git", "-C", str(checkout), "show", f"{rev}:{file}"]).decode()
    with urlopen(f"https://raw.githubusercontent.com/jsdyer/{name}/{rev}/{file}", timeout=45) as response:
        return response.read().decode()


def date_label(date):
    stamp = datetime.date.fromisoformat(date if len(date) == 10 else date + "-01")
    month = stamp.strftime("%B")
    return f"{month} {stamp.day}, {stamp.year}" if len(date) == 10 else f"{month} {stamp.year}"


def record(key, date, kind, title, clue, detail, record_url, record_label, source_url, source_label):
    return dict(id=key, year=int(date[:4]), date=date, dateLabel=date_label(date), kind=kind, title=title,
                clue=clue, detail=detail, recordUrl=record_url, recordLabel=record_label,
                sourceUrl=source_url, sourceLabel=source_label)


def make_deck(freenet_checkout, hub_checkout):
    networks = json.loads(load(FREE, "web/config.json", freenet_checkout))["networks"]
    network_index = {row["id"]: row for row in networks}
    board_rows = list(csv.DictReader(io.StringIO(load(FREE, "web/bbs-directory/boards.csv", freenet_checkout))))
    # Only read the source's literal edition map; do not execute external Python.
    tree = ast.parse(load(FREE, "scripts/bbs.py", freenet_checkout))
    editions = ast.literal_eval(next(node.value for node in tree.body
        if isinstance(node, ast.Assign) and isinstance(node.targets[0], ast.Name) and node.targets[0].id == "ISSUES"))
    issues = {row["date"]: row for row in json.loads(load(HUB, "archive-shelf/issues.json", hub_checkout))}
    cards = []
    for key, date, place, name, title, clue, detail in BOARDS:
        board = next(row for row in board_rows if (row["issue"], row["place"], row["name"]) == (date, place, name))
        date = board["issue"]
        label, periodical, page, source = editions[date]
        loc = place.lower().replace(" ", "-")
        slug = name.lower().replace("'", "-").replace(" ", "-")
        url = f"https://coolcode.ca/freenet-echo/bbs-directory/#bbs-{date}-{loc}-{slug}"
        cards.append(record(key, date, "Magazine listing", title, clue, detail, url,
                            "FreeNet Echo listing", source, f"{periodical}, {label}, p. {page}"))
    for key, network, date, title, clue, detail, source_label in MILESTONES:
        profile = network_index[network]
        milestone = next(row for row in profile["history"] if row[0] == date)
        date = milestone[0]
        source = milestone[2] if len(milestone) > 2 else profile["source"]
        params = urlencode({"left": network, "right": network})
        url = f"https://coolcode.ca/freenet-echo/?{params}#milestone-{network}-{date}"
        cards.append(record(key, date, "Network milestone", title, clue, detail, url,
                            "FreeNet Echo milestone", source, source_label))
    for key, date, page, search, permalink, title, clue, detail in RELEASES:
        issue = issues[date]
        date = issue["date"]
        base = "https://coolcode.ca/archive-shelf/"
        record_url = base + (f"records/{permalink}/" if permalink else "?" + urlencode({"q": search, "issue": date}))
        cards.append(record(key, date, "Survey release", title, clue, detail, record_url,
                            "Archive Shelf record", issue["original"] + f"#page={page}",
                            f"Statistics Canada, The Daily, p. {page}"))
    cards.sort(key=lambda row: row["date"])
    if len(set(row["id"] for row in cards)) != len(cards):
        raise ValueError("Duplicate record identifiers")
    return ("// Generated by scripts/import_yesterdays_internet.py from the pinned CoolCode collections.\n"
            + "export const records = " + json.dumps(cards, indent=2, ensure_ascii=False) + ";\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--freenet", type=Path, help="FreeNet Echo git checkout")
    parser.add_argument("--hub", type=Path, help="CoolCode hub git checkout containing Archive Shelf")
    parser.add_argument("--check", action="store_true", help="Compare output with the saved deck")
    args = parser.parse_args()
    output = make_deck(args.freenet, args.hub)
    if args.check:
        if OUT.read_text(encoding="utf-8") != output:
            parser.exit(1, "Saved deck differs from the reviewed inputs.\n")
    else:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(output, encoding="utf-8")
