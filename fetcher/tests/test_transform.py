from datetime import date, datetime, timezone

from fetcher.transform import build_logs, build_players, build_today, current_season


def row(pid, name, team, day, matchup, minutes, pts, reb=5, ast=4, fg3m=2):
    return {
        "PLAYER_ID": pid, "PLAYER_NAME": name, "TEAM_ABBREVIATION": team,
        "GAME_DATE": day, "MATCHUP": matchup, "MIN": minutes,
        "PTS": pts, "REB": reb, "AST": ast, "FG3M": fg3m, "STL": 1, "BLK": 0, "TOV": 3,
    }


ROWS = [
    row(1, "Nikola Jokić", "DEN", "2026-11-01", "DEN vs. LAL", 35, 30),
    row(1, "Nikola Jokić", "DEN", "2026-11-03", "DEN @ BOS", None, 0),
    row(2, "Troca Time", "DEN", "2026-11-01", "DEN @ PHX", 20, 10),
    row(2, "Troca Time", "LAL", "2026-11-10", "LAL vs. DEN", 25, 12),
]


def test_build_logs_formato_e_casa_fora():
    logs = build_logs(ROWS)
    assert logs["1"][1] == ["2026-11-01", "LAL", True, 35, 30, 5, 4, 2, 1, 0, 3]
    assert logs["1"][0][1:4] == ["BOS", False, 0]


def test_build_logs_ordena_do_mais_recente():
    logs = build_logs(ROWS)
    assert [g[0] for g in logs["2"]] == ["2026-11-10", "2026-11-01"]


def test_jogador_trocado_mantem_adversario_de_cada_jogo():
    logs = build_logs(ROWS)
    assert [g[1] for g in logs["2"]] == ["DEN", "PHX"]
    players = {p["id"]: p for p in build_players(ROWS)}
    assert players[2]["team"] == "LAL"


def test_build_players_time_do_jogo_mais_recente():
    players = {p["id"]: p for p in build_players(ROWS)}
    assert players[1] == {"id": 1, "name": "Nikola Jokić", "team": "DEN"}
    assert players[2]["team"] == "LAL"


def test_build_today_filtra_janela_e_ordena():
    now = datetime(2026, 12, 15, 21, 0, tzinfo=timezone.utc)
    games = [
        {"home": "BOS", "away": "NYK", "tipoff": "2026-12-16T00:30:00Z"},
        {"home": "DEN", "away": "LAL", "tipoff": "2026-12-16T00:00:00Z"},
        {"home": "MIA", "away": "ORL", "tipoff": "2026-12-01T00:00:00Z"},
        {"home": "PHX", "away": "GSW", "tipoff": "2026-12-25T00:00:00Z"},
    ]
    assert build_today(games, now) == [
        {"home": "DEN", "away": "LAL", "tipoff": "2026-12-16T00:00:00Z"},
        {"home": "BOS", "away": "NYK", "tipoff": "2026-12-16T00:30:00Z"},
    ]


def test_current_season():
    assert current_season(date(2026, 12, 15)) == "2026-27"
    assert current_season(date(2027, 3, 1)) == "2026-27"
    assert current_season(date(2027, 10, 20)) == "2027-28"


def test_temporadas_anteriores_e_ano_da_espn():
    from fetcher.transform import espn_year, previous_seasons
    assert previous_seasons("2026-27", 2) == ["2025-26", "2024-25"]
    assert espn_year("2025-26") == 2026
