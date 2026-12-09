"""Optional Supabase Postgres logging. Everything is a no-op when DATABASE_URL is not set."""
import json
import logging
import os

import psycopg
from psycopg.errors import UniqueViolation
from psycopg.rows import dict_row

log = logging.getLogger("bank-api.db")


class DuplicateEmailError(Exception):
    """Raised when attempting to register an email that already exists."""


def enabled() -> bool:
    return bool(os.environ.get("DATABASE_URL"))


def _conn():
    return psycopg.connect(os.environ["DATABASE_URL"], connect_timeout=5, autocommit=True, row_factory=dict_row,
                           prepare_threshold=None)


def create_user(email: str, password_hash: str) -> dict:
    try:
        with _conn() as c:
            row = c.execute(
                "insert into users (email, password_hash) values (lower(%s), %s) "
                "returning id, email, created_at",
                (email, password_hash),
            ).fetchone()
    except UniqueViolation as e:
        raise DuplicateEmailError from e
    row["created_at"] = row["created_at"].isoformat()
    return row


def get_user_by_email(email: str) -> dict | None:
    with _conn() as c:
        row = c.execute(
            "select id, email, password_hash, created_at from users where lower(email) = lower(%s)",
            (email,),
        ).fetchone()
    if row:
        row["created_at"] = row["created_at"].isoformat()
    return row


def get_user_by_id(user_id: int) -> dict | None:
    with _conn() as c:
        row = c.execute(
            "select id, email, created_at from users where id = %s",
            (user_id,),
        ).fetchone()
    if row:
        row["created_at"] = row["created_at"].isoformat()
    return row


def log_prediction(source: str, payload: dict, probability: float, predicted_yes: bool, threshold: float,
                   version: str, user_id: int | None = None):
    if not enabled():
        return
    try:
        with _conn() as c:
            c.execute("insert into predictions (source, input, probability, predicted_yes, threshold, model_version, user_id) "
                      "values (%s, %s::jsonb, %s, %s, %s, %s, %s)",
                      (source, json.dumps(payload), probability, predicted_yes, threshold, version, user_id))
    except Exception as e:  # logging must never break a prediction
        log.warning("log_prediction failed: %s", e)


def log_batch(filename: str, n_rows: int, n_positive: int, version: str, user_id: int | None = None):
    if not enabled():
        return
    try:
        with _conn() as c:
            c.execute("insert into batch_jobs (filename, n_rows, n_positive, model_version, user_id) values (%s, %s, %s, %s, %s)",
                      (filename, n_rows, n_positive, version, user_id))
    except Exception as e:
        log.warning("log_batch failed: %s", e)


def history(user_id: int, limit: int = 50) -> list[dict]:
    if not enabled():
        return []
    with _conn() as c:
        rows = c.execute("select id, created_at, source, input, probability, predicted_yes, model_version "
                         "from predictions where user_id = %s order by created_at desc limit %s",
                         (user_id, limit)).fetchall()
    for r in rows:
        r["created_at"] = r["created_at"].isoformat()
    return rows


def stats(user_id: int) -> dict:
    if not enabled():
        return {"enabled": False}
    with _conn() as c:
        tot = c.execute("select count(*) n, coalesce(avg(probability),0) avg_p, "
                        "count(*) filter (where predicted_yes) n_yes from predictions where user_id = %s",
                        (user_id,)).fetchone()
        daily = c.execute("select date_trunc('day', created_at)::date d, count(*) n, avg(probability) avg_p "
                          "from predictions where user_id = %s and created_at > now() - interval '30 days' "
                          "group by 1 order by 1", (user_id,)).fetchall()
        bins = c.execute("select width_bucket(probability, 0, 1, 10) b, count(*) n "
                         "from predictions where user_id = %s group by 1 order by 1", (user_id,)).fetchall()
        batches = c.execute("select count(*) n, coalesce(sum(n_rows),0) rows "
                            "from batch_jobs where user_id = %s", (user_id,)).fetchone()
    return {"enabled": True, "total": int(tot["n"]), "avg_probability": float(tot["avg_p"]), "predicted_yes": int(tot["n_yes"]),
            "daily": [{"date": str(r["d"]), "count": int(r["n"]), "avg_probability": float(r["avg_p"])} for r in daily],
            "score_histogram": [{"bucket": int(r["b"]), "count": int(r["n"])} for r in bins],
            "batch_jobs": int(batches["n"]), "batch_rows": int(batches["rows"])}
