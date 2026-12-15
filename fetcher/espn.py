"""Coleta pela ESPN (aceita acessos da nuvem do GitHub; stats.nba.com não aceita).

Gera linhas no mesmo formato do LeagueGameLog da NBA, para o transform.py continuar igual.
"""
from __future__ import annotations

import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import Callable
from zoneinfo import ZoneInfo

from fetcher.transform import espn_year

SITE = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba/"
WEB = "https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/"
ET = ZoneInfo("America/New_York")
ABBR = {"GS": "GSW", "NO": "NOP", "NY": "NYK", "SA": "SAS", "UTAH": "UTA", "WSH": "WAS"}


def nba_abbr(espn: str) -> str:
    return ABBR.get(espn, espn)


def _int(v) -> int:
    try:
        return int(round(float(str(v).split("-")[0])))
    except (TypeError, ValueError):
        return 0


def _utc(s: str) -> datetime:
    s = s.replace("Z", "+00:00")
    return datetime.fromisoformat(s).astimezone(timezone.utc)


def parse_gamelog(data: dict, player_id: int, name: str, season: str) -> list[dict]:
    labels = data.get("labels") or []
    col = {label: i for i, label in enumerate(labels)}
    events = data.get("events") or {}
    rows = []
    for st in data.get("seasonTypes") or []:
        if st.get("displayName") != f"{season} Regular Season":
            continue
        for cat in st.get("categories") or []:
            if cat.get("type") != "event":
                continue
            for e in cat.get("events") or []:
                info = events.get(e.get("eventId"))
                s = e.get("stats") or []
                if not info or len(s) < len(labels):
                    continue
                team = nba_abbr(info["team"]["abbreviation"])
                opp = nba_abbr(info["opponent"]["abbreviation"])
                sep = " @ " if info.get("atVs") == "@" else " vs. "
                get = lambda k: _int(s[col[k]]) if k in col else 0  # noqa: E731
                rows.append({
                    "PLAYER_ID": player_id, "PLAYER_NAME": name, "TEAM_ABBREVIATION": team,
                    "GAME_DATE": _utc(info["gameDate"]).astimezone(ET).strftime("%Y-%m-%d"),
                    "MATCHUP": f"{team}{sep}{opp}",
                    "MIN": get("MIN"), "PTS": get("PTS"), "REB": get("REB"), "AST": get("AST"),
                    "FG3M": get("3PT"), "STL": get("STL"), "BLK": get("BLK"), "TOV": get("TO"),
                })
    return rows


def parse_teams(data: dict) -> list[tuple[str, str]]:
    teams = data["sports"][0]["leagues"][0]["teams"]
    return [(t["team"]["id"], t["team"]["abbreviation"]) for t in teams]


def parse_roster(data: dict) -> list[tuple[int, str]]:
    return [(int(a["id"]), a["displayName"]) for a in data.get("athletes") or []]


def parse_scoreboard(data: dict) -> list[dict]:
    games = []
    for e in data.get("events") or []:
        sides = {c["homeAway"]: nba_abbr(c["team"]["abbreviation"]) for c in e["competitions"][0]["competitors"]}
        if "home" in sides and "away" in sides:
            games.append({"home": sides["home"], "away": sides["away"],
                          "tipoff": _utc(e["date"]).strftime("%Y-%m-%dT%H:%M:%SZ")})
    return games


def http_get_json(path: str) -> dict:
    base = WEB if path.startswith("athletes/") else SITE
    req = urllib.request.Request(base + path, headers={"User-Agent": "linha-certa/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.load(resp)


class EspnClient:
    def __init__(self, get_json: Callable[[str], dict] = http_get_json,
                 sleep: Callable[[float], None] = time.sleep, workers: int = 8):
        self.get_json, self.sleep, self.workers = get_json, sleep, workers

    def _retry(self, path: str, attempts: int = 3) -> dict:
        for i in range(attempts):
            try:
                return self.get_json(path)
            except Exception:  # noqa: BLE001
                if i == attempts - 1:
                    raise
                self.sleep(2 * (i + 1))
        raise RuntimeError("inalcançável")

    def players(self) -> list[tuple[int, str]]:
        if not hasattr(self, "_players"):
            found: list[tuple[int, str]] = []
            for team_id, _ in parse_teams(self._retry("teams")):
                found += parse_roster(self._retry(f"teams/{team_id}/roster"))
            self._players = found
        return self._players

    def _logs(self, season: str, query: str = "") -> list[dict]:
        players = self.players()

        def one(p):
            pid, name = p
            try:
                return parse_gamelog(self._retry(f"athletes/{pid}/gamelog{query}"), pid, name, season)
            except Exception as err:  # noqa: BLE001
                print(f"Jogador {name} ({pid}) falhou em {season}: {err}", file=sys.stderr)
                return None

        with ThreadPoolExecutor(self.workers) as pool:
            results = list(pool.map(one, players))
        failed = sum(r is None for r in results)
        if players and failed > len(players) * 0.2:
            raise RuntimeError(f"{failed} de {len(players)} jogadores falharam em {season}")
        return [row for r in results if r for row in r]

    def game_log(self, season: str) -> list[dict]:
        return self._logs(season)

    def past_logs(self, seasons: list[str]) -> list[dict]:
        rows: list[dict] = []
        for s in seasons:
            rows += self._logs(s, f"?season={espn_year(s)}")
        return rows

    def schedule(self, season: str) -> list[dict]:
        today = datetime.now(ET).date()
        games = []
        for d in range(-1, 3):
            day = (today + timedelta(days=d)).strftime("%Y%m%d")
            games += parse_scoreboard(self._retry(f"scoreboard?dates={day}"))
        return games
