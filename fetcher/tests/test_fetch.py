import json

import pytest

from fetcher.fetch import fetch_with_retry, run, write_atomic

ROW = {
    "PLAYER_ID": 1, "PLAYER_NAME": "Nikola Jokić", "TEAM_ABBREVIATION": "DEN",
    "GAME_DATE": "2026-12-10", "MATCHUP": "DEN vs. LAL", "MIN": 35,
    "PTS": 30, "REB": 12, "AST": 9, "FG3M": 2, "STL": 1, "BLK": 1, "TOV": 3,
}


class OkClient:
    def game_log(self, season):
        return [ROW]

    def schedule(self, season):
        return [{"home": "DEN", "away": "LAL", "tipoff": "2099-01-01T00:00:00Z"}]


class BrokenClient(OkClient):
    def schedule(self, season):
        raise ConnectionError("NBA fora do ar")


def test_fetch_with_retry_tenta_de_novo_ate_funcionar():
    calls, sleeps = [], []

    def flaky():
        calls.append(1)
        if len(calls) < 3:
            raise TimeoutError("lento")
        return "ok"

    assert fetch_with_retry(flaky, attempts=4, base_delay=1, sleep=sleeps.append) == "ok"
    assert len(calls) == 3
    assert sleeps == [1, 2]


def test_fetch_with_retry_relanca_depois_da_ultima_tentativa():
    def always_fails():
        raise TimeoutError("lento")

    with pytest.raises(TimeoutError):
        fetch_with_retry(always_fails, attempts=2, base_delay=1, sleep=lambda s: None)


def test_write_atomic_grava_json(tmp_path):
    write_atomic(tmp_path / "a.json", {"x": "é"})
    assert json.loads((tmp_path / "a.json").read_text(encoding="utf-8")) == {"x": "é"}
    assert not list(tmp_path.glob("*.tmp"))


def test_run_com_falha_nao_toca_nos_arquivos_antigos(tmp_path):
    old = {}
    for name in ["players.json", "logs.json", "today.json", "meta.json"]:
        (tmp_path / name).write_bytes(b'{"antigo": true}')
        old[name] = b'{"antigo": true}'

    assert run(tmp_path, client=BrokenClient(), sleep=lambda s: None) is False
    for name, content in old.items():
        assert (tmp_path / name).read_bytes() == content


def test_run_ok_grava_os_quatro_arquivos(tmp_path):
    assert run(tmp_path, client=OkClient(), sleep=lambda s: None) is True
    players = json.loads((tmp_path / "players.json").read_text(encoding="utf-8"))
    logs = json.loads((tmp_path / "logs.json").read_text(encoding="utf-8"))
    meta = json.loads((tmp_path / "meta.json").read_text(encoding="utf-8"))
    json.loads((tmp_path / "today.json").read_text(encoding="utf-8"))
    assert players == [{"id": 1, "name": "Nikola Jokić", "team": "DEN"}]
    assert logs["1"][0][:2] == ["2026-12-10", "LAL"]
    assert meta["updated_at"].endswith("Z")
    assert meta["season"]
