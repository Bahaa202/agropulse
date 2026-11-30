import json
import os
import time
import traceback
from pathlib import Path

import psycopg2
from psycopg2.extras import Json

from analyze import run_analysis
from timeseries import run_timeseries

DSN = os.environ["DATABASE_URL"]
DATA_DIR = Path(os.environ.get("DATA_DIR", "/data/analyses"))
POLL_SECONDS = int(os.environ.get("POLL_SECONDS", "5"))

CLAIM_SQL = """
UPDATE analyses SET status = 'running'
WHERE id = (
    SELECT id FROM analyses WHERE status = 'pending'
    ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
)
RETURNING id, plot_id, params
"""


def process(conn, analysis_id, plot_id, params):
    with conn.cursor() as cur:
        cur.execute("SELECT ST_AsGeoJSON(geom) FROM plots WHERE id = %s", (plot_id,))
        geom = json.loads(cur.fetchone()[0])
    try:
        fn = run_timeseries if params.get("kind") == "timeseries" else run_analysis
        report = fn(
            geom,
            params["start"],
            params["end"],
            DATA_DIR / str(analysis_id),
            params.get("max_cloud", 20),
        )
        status, payload = "done", report
    except Exception as e:
        traceback.print_exc()
        status, payload = "failed", {"error": str(e)}
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE analyses SET status = %s, report = %s WHERE id = %s",
            (status, Json(payload), analysis_id),
        )
    print(f"analysis {analysis_id}: {status}", flush=True)


def main():
    conn = psycopg2.connect(DSN)
    conn.autocommit = True
    print("worker started", flush=True)
    while True:
        with conn.cursor() as cur:
            cur.execute(CLAIM_SQL)
            row = cur.fetchone()
        if row is None:
            time.sleep(POLL_SECONDS)
            continue
        print(f"picked analysis {row[0]}", flush=True)
        process(conn, *row)


if __name__ == "__main__":
    main()
