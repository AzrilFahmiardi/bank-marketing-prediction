import io
import sys
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "ml" / "src"))
sys.path.insert(0, str(ROOT / "api"))

from app import auth, db  # noqa: E402
from app.main import app  # noqa: E402

SAMPLE = {"age": 41, "job": "technician", "marital": "married", "education": "university.degree", "default": "no",
          "housing": "yes", "loan": "no", "contact": "cellular", "month": "may", "day_of_week": "thu",
          "campaign": 2, "pdays": 999, "previous": 0, "poutcome": "nonexistent", "emp.var.rate": 1.1,
          "cons.price.idx": 93.994, "cons.conf.idx": -36.4, "euribor3m": 4.857, "nr.employed": 5191.0}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def fake_db(monkeypatch):
    users: list[dict] = []
    predictions: list[dict] = []
    batches: list[dict] = []

    def create_user(email: str, password_hash: str) -> dict:
        norm = email.lower()
        if any(u["email"] == norm for u in users):
            raise db.DuplicateEmailError()
        u = {
            "id": len(users) + 1,
            "email": norm,
            "password_hash": password_hash,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        users.append(u)
        return {"id": u["id"], "email": u["email"], "created_at": u["created_at"]}

    def get_user_by_email(email: str) -> dict | None:
        norm = email.lower()
        for u in users:
            if u["email"] == norm:
                return dict(u)
        return None

    def get_user_by_id(user_id: int) -> dict | None:
        for u in users:
            if u["id"] == user_id:
                return {"id": u["id"], "email": u["email"], "created_at": u["created_at"]}
        return None

    def log_prediction(source: str, payload: dict, probability: float, predicted_yes: bool,
                       threshold: float, version: str, user_id: int | None = None):
        predictions.append({
            "id": len(predictions) + 1,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "source": source,
            "input": payload,
            "probability": probability,
            "predicted_yes": predicted_yes,
            "model_version": version,
            "user_id": user_id,
        })

    def log_batch(filename: str, n_rows: int, n_positive: int, version: str, user_id: int | None = None):
        batches.append({
            "id": len(batches) + 1,
            "filename": filename,
            "n_rows": n_rows,
            "n_positive": n_positive,
            "model_version": version,
            "user_id": user_id,
        })

    def history(user_id: int, limit: int = 50) -> list[dict]:
        mine = [p for p in reversed(predictions) if p["user_id"] == user_id][:limit]
        return [{k: v for k, v in p.items() if k != "user_id"} for p in mine]

    def stats(user_id: int) -> dict:
        mine = [p for p in predictions if p["user_id"] == user_id]
        my_batches = [b for b in batches if b["user_id"] == user_id]
        n = len(mine)
        return {
            "enabled": True,
            "total": n,
            "avg_probability": (sum(p["probability"] for p in mine) / n) if n else 0.0,
            "predicted_yes": sum(1 for p in mine if p["predicted_yes"]),
            "daily": [],
            "score_histogram": [],
            "batch_jobs": len(my_batches),
            "batch_rows": sum(b["n_rows"] for b in my_batches),
        }

    monkeypatch.setattr(db, "enabled", lambda: True)
    monkeypatch.setattr(db, "create_user", create_user)
    monkeypatch.setattr(db, "get_user_by_email", get_user_by_email)
    monkeypatch.setattr(db, "get_user_by_id", get_user_by_id)
    monkeypatch.setattr(db, "log_prediction", log_prediction)
    monkeypatch.setattr(db, "log_batch", log_batch)
    monkeypatch.setattr(db, "history", history)
    monkeypatch.setattr(db, "stats", stats)
    return {"users": users, "predictions": predictions, "batches": batches}


def _auth_headers(client: TestClient, email: str = "user@example.com", password: str = "secret123") -> dict[str, str]:
    r = client.post("/auth/register", json={"email": email, "password": password})
    assert r.status_code == 201
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_metadata(client):
    m = client.get("/metadata").json()
    assert len(m["features"]) == 19 and m["models"]


def test_protected_routes_require_auth(client):
    assert client.get("/auth/me").status_code == 401
    assert client.post("/predict", json=SAMPLE).status_code == 401
    assert client.get("/history").status_code == 401
    assert client.get("/stats").status_code == 401
    buf = io.BytesIO(b"age,job\n30,admin.\n")
    assert client.post("/predict/batch", files={"file": ("x.csv", buf, "text/csv")}).status_code == 401


def test_register_login_and_me(client, fake_db):
    r = client.post("/auth/register", json={"email": " Alice@Example.com ", "password": "password123"})
    assert r.status_code == 201
    body = r.json()
    assert body["token_type"] == "bearer"
    assert body["user"]["email"] == "alice@example.com"

    dup = client.post("/auth/register", json={"email": "alice@example.com", "password": "password123"})
    assert dup.status_code == 409

    bad_pw = client.post("/auth/register", json={"email": "bob@example.com", "password": "short"})
    assert bad_pw.status_code == 422

    bad_email = client.post("/auth/register", json={"email": "not-an-email", "password": "password123"})
    assert bad_email.status_code == 422

    wrong_login = client.post("/auth/login", json={"email": "alice@example.com", "password": "wrong"})
    assert wrong_login.status_code == 401

    login = client.post("/auth/login", json={"email": "ALICE@example.com", "password": "password123"})
    assert login.status_code == 200
    token = login.json()["access_token"]

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200 and me.json()["email"] == "alice@example.com"

    bad_tok = client.get("/auth/me", headers={"Authorization": "Bearer invalid.token.here"})
    assert bad_tok.status_code == 401


def test_predict(client, fake_db):
    headers = _auth_headers(client)
    r = client.post("/predict", json=SAMPLE, headers=headers)
    assert r.status_code == 200
    j = r.json()
    assert 0 <= j["probability"] <= 1 and 0 <= j["percentile"] <= 100
    assert isinstance(j["predicted_yes"], bool) and isinstance(j["factors"], list)


def test_predict_rejects_bad_category(client, fake_db):
    headers = _auth_headers(client)
    assert client.post("/predict", json={**SAMPLE, "job": "astronaut"}, headers=headers).status_code == 422


def test_predict_rejects_out_of_range(client, fake_db):
    headers = _auth_headers(client)
    assert client.post("/predict", json={**SAMPLE, "age": 5}, headers=headers).status_code == 422


def test_batch(client, fake_db):
    headers = _auth_headers(client)
    df = pd.DataFrame([SAMPLE, {**SAMPLE, "age": 30, "poutcome": "success", "pdays": 3, "previous": 1}])
    buf = io.BytesIO(df.to_csv(index=False).encode())
    r = client.post("/predict/batch", files={"file": ("x.csv", buf, "text/csv")}, headers=headers)
    assert r.status_code == 200 and r.json()["n_rows"] == 2


def test_batch_missing_columns(client, fake_db):
    headers = _auth_headers(client)
    buf = io.BytesIO(b"age,job\n30,admin.\n")
    r = client.post("/predict/batch", files={"file": ("x.csv", buf, "text/csv")}, headers=headers)
    assert r.status_code == 422


def test_per_user_history_isolation(client, fake_db):
    h_alice = _auth_headers(client, "alice@example.com")
    h_bob = _auth_headers(client, "bob@example.com")

    assert client.post("/predict", json=SAMPLE, headers=h_alice).status_code == 200

    alice_hist = client.get("/history", headers=h_alice).json()
    bob_hist = client.get("/history", headers=h_bob).json()
    assert len(alice_hist["items"]) == 1
    assert len(bob_hist["items"]) == 0

    alice_stats = client.get("/stats", headers=h_alice).json()
    bob_stats = client.get("/stats", headers=h_bob).json()
    assert alice_stats["total"] == 1
    assert bob_stats["total"] == 0


def test_auth_and_history_without_db(client, monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert client.post("/auth/register", json={"email": "a@b.com", "password": "password123"}).status_code == 503
    token = auth.create_access_token(1, "a@b.com")
    assert client.get("/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 503

    app.dependency_overrides[auth.get_current_user] = lambda: {"id": 1, "email": "a@b.com", "created_at": ""}
    try:
        assert client.get("/history").json() == {"enabled": False, "items": []}
    finally:
        app.dependency_overrides.clear()
