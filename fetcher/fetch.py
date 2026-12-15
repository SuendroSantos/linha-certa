"""Baixa os dados da NBA e grava os JSONs do app. Nunca apaga dados antigos em caso de falha."""
from __future__ import annotations

import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, TypeVar

if __package__ in (None, ""):  # permite `python fetcher/fetch.py`
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fetcher.transform import build_logs, build_players, build_today, current_season

T = TypeVar("T")


def fetch_with_retry(call: Callable[[], T], attempts: int = 4, base_delay: float = 5.0,
                     sleep: Callable[[float], None] = time.sleep) -> T:
    for i in range(attempts):
        try:
            return call()
        except Exception as err:  # noqa: BLE001 — qualquer falha de rede conta
            if i == attempts - 1:
                raise
            print(f"Tentativa {i + 1} falhou ({err}); tentando de novo...", file=sys.stderr)
            sleep(base_delay * 2 ** i)
    raise RuntimeError("inalcançável")


def write_atomic(path: Path, data) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, path)


class NbaClient:
    def game_log(self, season: str) -> list[dict]:
        from nba_api.stats.endpoints import leaguegamelog

        result = leaguegamelog.LeagueGameLog(
            player_or_team_abbreviation="P", season=season,
            season_type_all_star="Regular Season", timeout=60,
        )  # sem headers=: os cabeçalhos padrão do nba_api são os que o stats.nba.com aceita
        return result.get_data_frames()[0].to_dict("records")

    def schedule(self, season: str) -> list[dict]:
        from nba_api.stats.endpoints import scheduleleaguev2

        df = scheduleleaguev2.ScheduleLeagueV2(season=season, timeout=60).get_data_frames()[0]
        return [
            {"home": r["homeTeam_teamTricode"], "away": r["awayTeam_teamTricode"], "tipoff": r["gameDateTimeUTC"]}
            for r in df.to_dict("records")
            if r["homeTeam_teamTricode"] and r["awayTeam_teamTricode"]
        ]


def run(out_dir: Path, client=None, sleep: Callable[[float], None] = time.sleep) -> bool:
    client = client or NbaClient()
    now = datetime.now(timezone.utc)
    season = current_season(now.date())
    try:
        rows = fetch_with_retry(lambda: client.game_log(season), sleep=sleep)
        sleep(1)  # pausa curta entre chamadas, para não parecer robô agressivo
        schedule = fetch_with_retry(lambda: client.schedule(season), sleep=sleep)
        files = {
            "today.json": build_today(schedule, now),
            "meta.json": {"updated_at": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "season": season},
        }
        if rows:
            files["players.json"] = build_players(rows)
            files["logs.json"] = build_logs(rows)
        else:
            # Entressafra (temporada nova sem jogos ainda): mantém os jogos da temporada passada,
            # mas atualiza agenda e meta para o robô continuar ativo no GitHub.
            print("Temporada sem jogos ainda; mantendo os jogos anteriores.")
    except Exception as err:  # noqa: BLE001
        print(f"Coleta falhou, dados antigos mantidos: {err}", file=sys.stderr)
        return False
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, empty in (("players.json", []), ("logs.json", {})):
        if name not in files and not (out_dir / name).exists():
            files[name] = empty
    for name, data in files.items():
        write_atomic(out_dir / name, data)
    print(f"Ok: {len(rows)} linhas de jogos, {len(files['today.json'])} jogos próximos.")
    return True


def main(out_dir: Path, client=None, sleep: Callable[[float], None] = time.sleep) -> int:
    """Código de saída: 1 quando a coleta falha, para a execução ficar vermelha no GitHub."""
    return 0 if run(out_dir, client=client, sleep=sleep) else 1


if __name__ == "__main__":
    sys.exit(main(Path(__file__).resolve().parent.parent / "app" / "data"))
