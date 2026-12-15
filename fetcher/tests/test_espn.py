from fetcher.espn import EspnClient, nba_abbr, parse_gamelog, parse_roster, parse_scoreboard, parse_teams
from fetcher.transform import build_logs

LABELS = ["MIN", "FG", "FG%", "3PT", "3P%", "FT", "FT%", "REB", "AST", "BLK", "STL", "PF", "TO", "PTS"]


def stats(mn, pts, reb, ast, tpm):
    return [str(mn), "9-14", "64.3", f"{tpm}-5", "0.0", "1-1", "100.0", str(reb), str(ast), "1", "2", "4", "3", str(pts)]


GAMELOG = {
    "labels": LABELS,
    "events": {
        "1": {"gameDate": "2026-12-13T02:30:00.000+00:00", "atVs": "@",
              "team": {"abbreviation": "DEN"}, "opponent": {"abbreviation": "UTAH"}},
        "2": {"gameDate": "2026-12-11T00:00:00.000+00:00", "atVs": "vs",
              "team": {"abbreviation": "DEN"}, "opponent": {"abbreviation": "GS"}},
        "3": {"gameDate": "2026-10-10T00:00:00.000+00:00", "atVs": "vs",
              "team": {"abbreviation": "DEN"}, "opponent": {"abbreviation": "LAL"}},
    },
    "seasonTypes": [
        {"displayName": "2026-27 Regular Season", "categories": [
            {"type": "event", "events": [{"eventId": "1", "stats": stats(30, 19, 5, 10, 0)}]},
            {"type": "event", "events": [{"eventId": "2", "stats": stats(32, 18, 4, 7, 2)}]},
        ]},
        {"displayName": "2026-27 Preseason", "categories": [
            {"type": "event", "events": [{"eventId": "3", "stats": stats(20, 10, 3, 3, 1)}]},
        ]},
    ],
}


def test_siglas_da_espn_viram_siglas_da_nba():
    assert [nba_abbr(a) for a in ["GS", "NO", "NY", "SA", "UTAH", "WSH", "DEN"]] == ["GSW", "NOP", "NYK", "SAS", "UTA", "WAS", "DEN"]


def test_gamelog_so_temporada_regular_com_data_dos_eua():
    rows = parse_gamelog(GAMELOG, 3112335, "Nikola Jokić", "2026-27")
    assert len(rows) == 2
    first = next(r for r in rows if r["MATCHUP"] == "DEN @ UTA")
    # 02:30 UTC de 13/12 = noite de 12/12 nos EUA
    assert first["GAME_DATE"] == "2026-12-12"
    assert (first["MIN"], first["PTS"], first["REB"], first["AST"], first["FG3M"]) == (30, 19, 5, 10, 0)
    assert (first["STL"], first["BLK"], first["TOV"]) == (2, 1, 3)
    second = next(r for r in rows if r["GAME_DATE"] == "2026-12-10")
    assert second["MATCHUP"] == "DEN vs. GSW"


def test_gamelog_alimenta_o_formato_do_app():
    logs = build_logs(parse_gamelog(GAMELOG, 3112335, "Nikola Jokić", "2026-27"))
    assert logs["3112335"][0] == ["2026-12-12", "UTA", False, 30, 19, 5, 10, 0, 2, 1, 3]


def test_gamelog_sem_temporada_regular_devolve_vazio():
    assert parse_gamelog({"labels": LABELS, "events": {}, "seasonTypes": []}, 1, "X", "2026-27") == []


def test_teams_roster_e_scoreboard():
    teams = {"sports": [{"leagues": [{"teams": [{"team": {"id": "7", "abbreviation": "DEN"}}]}]}]}
    assert parse_teams(teams) == [("7", "DEN")]
    roster = {"athletes": [{"id": "3112335", "displayName": "Nikola Jokić"}]}
    assert parse_roster(roster) == [(3112335, "Nikola Jokić")]
    sb = {"events": [{"date": "2026-12-17T00:00Z", "competitions": [{"competitors": [
        {"homeAway": "home", "team": {"abbreviation": "BOS"}},
        {"homeAway": "away", "team": {"abbreviation": "WSH"}}]}]}]}
    assert parse_scoreboard(sb) == [{"home": "BOS", "away": "WAS", "tipoff": "2026-12-17T00:00:00Z"}]


def test_client_junta_todos_os_jogadores_e_ignora_falha_de_um():
    pages = {
        "teams": {"sports": [{"leagues": [{"teams": [{"team": {"id": "7", "abbreviation": "DEN"}}]}]}]},
        "teams/7/roster": {"athletes": [{"id": str(i), "displayName": f"J{i}"} for i in range(1, 6)]
                           + [{"id": "999", "displayName": "Falha"}]},
        **{f"athletes/{i}/gamelog": GAMELOG for i in range(1, 6)},
    }

    def get_json(path):
        if path not in pages:
            raise ConnectionError(path)
        return pages[path]

    rows = EspnClient(get_json=get_json, sleep=lambda s: None).game_log("2026-27")
    assert {r["PLAYER_ID"] for r in rows} == {1, 2, 3, 4, 5}
    assert len(rows) == 10


def test_client_falha_se_a_maioria_dos_jogadores_falhar():
    import pytest

    pages = {
        "teams": {"sports": [{"leagues": [{"teams": [{"team": {"id": "7", "abbreviation": "DEN"}}]}]}]},
        "teams/7/roster": {"athletes": [{"id": str(i), "displayName": f"J{i}"} for i in range(10)]},
    }

    def get_json(path):
        if path not in pages:
            raise ConnectionError(path)
        return pages[path]

    with pytest.raises(RuntimeError):
        EspnClient(get_json=get_json, sleep=lambda s: None).game_log("2026-27")


def test_client_busca_temporadas_passadas_com_o_ano_da_espn():
    past = {**GAMELOG, "seasonTypes": [{**GAMELOG["seasonTypes"][0], "displayName": "2025-26 Regular Season"}]}
    pages = {
        "teams": {"sports": [{"leagues": [{"teams": [{"team": {"id": "7", "abbreviation": "DEN"}}]}]}]},
        "teams/7/roster": {"athletes": [{"id": "1", "displayName": "J1"}]},
        "athletes/1/gamelog": GAMELOG,
        "athletes/1/gamelog?season=2026": past,
    }
    client = EspnClient(get_json=lambda p: pages[p], sleep=lambda s: None)
    client.game_log("2026-27")
    rows = client.past_logs(["2025-26"])
    assert len(rows) == 2 and {r["PLAYER_ID"] for r in rows} == {1}
