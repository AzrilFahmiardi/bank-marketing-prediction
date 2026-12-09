import io
import os
from contextlib import asynccontextmanager
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from fastapi import BackgroundTasks, Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from bank_marketing.features import RAW_FEATURES

from . import auth, db
from .schemas import AuthResponse, BatchResponse, Customer, LoginRequest, PredictResponse, RegisterRequest, UserOut
from .service import ModelService

# Local development: read api/.env if present. On Vercel there is no file, real env vars are used.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

MAX_BATCH_ROWS = 20000
state: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    state["svc"] = ModelService()
    yield


app = FastAPI(title="Bank Marketing Prediction API", version="1.0.0", lifespan=lifespan,
              description="Scores bank customers by their likelihood of subscribing to a term deposit.")

origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_origin_regex=os.environ.get("CORS_ORIGIN_REGEX"),
                   allow_methods=["*"], allow_headers=["*"])


@app.get("/health")
def health():
    svc: ModelService = state["svc"]
    return {"status": "ok", "model": svc.name, "model_version": svc.version, "database": db.enabled()}


@app.get("/metadata")
def metadata():
    return state["svc"].metadata


@app.post("/auth/register", response_model=AuthResponse, status_code=201)
def register(req: RegisterRequest):
    if not db.enabled():
        raise HTTPException(503, "Database is not configured")
    pw_hash = auth.hash_password(req.password)
    try:
        user = db.create_user(req.email, pw_hash)
    except db.DuplicateEmailError:
        raise HTTPException(409, "Email already registered")
    except Exception as e:
        raise HTTPException(503, f"Database unavailable: {e}")
    token = auth.create_access_token(user["id"], user["email"])
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.post("/auth/login", response_model=AuthResponse)
def login(req: LoginRequest):
    if not db.enabled():
        raise HTTPException(503, "Database is not configured")
    try:
        row = db.get_user_by_email(req.email)
    except Exception as e:
        raise HTTPException(503, f"Database unavailable: {e}")
    if not row or not auth.verify_password(req.password, row["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    user = {"id": row["id"], "email": row["email"], "created_at": row["created_at"]}
    token = auth.create_access_token(user["id"], user["email"])
    return {"access_token": token, "token_type": "bearer", "user": user}


@app.get("/auth/me", response_model=UserOut)
def me(user: dict = Depends(auth.get_current_user)):
    return user


@app.post("/predict", response_model=PredictResponse)
def predict(customer: Customer, bg: BackgroundTasks, user: dict = Depends(auth.get_current_user)):
    svc: ModelService = state["svc"]
    row = customer.to_row()
    res = svc.predict_one(row)
    bg.add_task(db.log_prediction, "single", row, res["probability"], res["predicted_yes"], res["threshold"],
                svc.version, user["id"])
    return res


@app.post("/predict/batch", response_model=BatchResponse)
async def predict_batch(bg: BackgroundTasks, file: UploadFile = File(...), user: dict = Depends(auth.get_current_user)):
    svc: ModelService = state["svc"]
    raw = await file.read()
    try:
        text = raw.decode("utf-8-sig")
        sep = ";" if text.split("\n", 1)[0].count(";") > text.split("\n", 1)[0].count(",") else ","
        df = pd.read_csv(io.StringIO(text), sep=sep)
    except Exception:
        raise HTTPException(400, "File is not a readable CSV")
    missing = [c for c in RAW_FEATURES if c not in df.columns]
    if missing:
        raise HTTPException(422, f"Missing columns: {', '.join(missing)}")
    if len(df) == 0 or len(df) > MAX_BATCH_ROWS:
        raise HTTPException(422, f"CSV must have between 1 and {MAX_BATCH_ROWS} rows")
    for col, opts in svc.options.items():
        bad = sorted(set(df[col].astype(str)) - set(opts))
        if bad:
            raise HTTPException(422, f"Invalid values in '{col}': {', '.join(bad[:5])}")
    try:
        res = svc.predict_batch(df[RAW_FEATURES])
    except Exception as e:
        raise HTTPException(422, f"Could not score the file: {e}")
    bg.add_task(db.log_batch, file.filename or "upload.csv", res["n_rows"], res["n_predicted_yes"],
                svc.version, user["id"])
    return res


@app.get("/history")
def history(limit: int = 50, user: dict = Depends(auth.get_current_user)):
    if not db.enabled():
        return {"enabled": False, "items": []}
    try:
        return {"enabled": True, "items": db.history(user["id"], min(max(limit, 1), 200))}
    except Exception as e:
        raise HTTPException(503, f"Database unavailable: {e}")


@app.get("/stats")
def stats(user: dict = Depends(auth.get_current_user)):
    try:
        return db.stats(user["id"])
    except Exception as e:
        raise HTTPException(503, f"Database unavailable: {e}")
