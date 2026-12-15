"""Funções puras: linhas da API da NBA -> arquivos JSON do app."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

STAT_COLS = ["PTS", "REB", "AST", "FG3M", "STL", "BLK", "TOV"]


def _opp_home(matchup: str) -> tuple[str, bool]:
    # "DEN vs. LAL" (casa) | "DEN @ LAL" (fora)
    if " @ " in matchup:
        return matchup.split(" @ ")[1].strip(), False
    return matchup.split(" vs. ")[1].strip(), True


def _int(v) -> int:
    try:
        return int(round(float(v)))
    except (TypeError, ValueError):
        return 0


def build_logs(rows: list[dict]) -> dict[str, list[list]]:
    logs: dict[str, list[list]] = {}
    for r in rows:
        opp, home = _opp_home(r["MATCHUP"])
        game = [r["GAME_DATE"][:10], opp, home, _int(r["MIN"])] + [_int(r[c]) for c in STAT_COLS]
        logs.setdefault(str(r["PLAYER_ID"]), []).append(game)
    for games in logs.values():
        games.sort(key=lambda g: g[0], reverse=True)
    return logs


def build_players(rows: list[dict]) -> list[dict]:
    latest: dict[int, dict] = {}
    for r in rows:
        pid = int(r["PLAYER_ID"])
        if pid not in latest or r["GAME_DATE"] > latest[pid]["GAME_DATE"]:
            latest[pid] = r
    players = [{"id": pid, "name": r["PLAYER_NAME"], "team": r["TEAM_ABBREVIATION"]} for pid, r in latest.items()]
    return sorted(players, key=lambda p: p["name"])


def _parse_utc(s: str) -> datetime:
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def build_today(games: list[dict], now: datetime) -> list[dict]:
    """Jogos entre 6h atrás e 48h à frente, em ordem de horário."""
    start, end = now - timedelta(hours=6), now + timedelta(hours=48)
    keep = [
        {"home": g["home"], "away": g["away"], "tipoff": g["tipoff"]}
        for g in games
        if start <= _parse_utc(g["tipoff"]) <= end
    ]
    return sorted(keep, key=lambda g: g["tipoff"])


def current_season(today: date) -> str:
    start = today.year if today.month >= 8 else today.year - 1
    return f"{start}-{str(start + 1)[2:]}"


def previous_seasons(season: str, n: int) -> list[str]:
    start = int(season[:4])
    return [f"{y}-{str(y + 1)[2:]}" for y in range(start - 1, start - 1 - n, -1)]


def espn_year(season: str) -> int:
    """A ESPN identifica a temporada pelo ano em que ela termina: 2025-26 -> 2026."""
    return int(season[:4]) + 1
