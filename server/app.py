import json
import os
import re
import socket
import time
from datetime import datetime, timezone

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.2")
OLLAMA_TIMEOUT = float(os.environ.get("OLLAMA_TIMEOUT", "120"))

_start_monotonic = time.monotonic()
_total_requests = 0
_requests_today = 0
_day_key: object = None
JSON_TEMPLATE: list[dict[str, object]] = [
    {
        "title": "string",
        "subtitle": "string",
        "price": "string",
        "url": "string",
        "rating": "string",
        "imageURL": "string",
        "rating_score": 0.0,
        "rating_number": 0,
    }
]


def _bump_request_count() -> None:
    global _total_requests, _requests_today, _day_key
    _total_requests += 1
    today = datetime.now(timezone.utc).date()
    if _day_key != today:
        _day_key = today
        _requests_today = 1
    else:
        _requests_today += 1


def _uptime_seconds() -> float:
    return round(time.monotonic() - _start_monotonic, 3)


async def _ollama_reachable() -> tuple[bool, str]:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(f"{OLLAMA_URL}/api/tags")
            if r.status_code == 200:
                return True, "reachable"
            return False, f"http_{r.status_code}"
    except Exception as e:
        return False, str(e)


async def _health_payload() -> dict:
    ok, detail = await _ollama_reachable()
    return {
        "api": {"status": "up"},
        "uptime_seconds": _uptime_seconds(),
        "ollama": {
            "healthy": ok,
            "detail": detail,
        },
    }


app = FastAPI(title="abnb_data_aggregator")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def count_requests_middleware(request, call_next):
    _bump_request_count()
    
    return await call_next(request)


@app.get("/health")
async def health():
    return await _health_payload()


@app.get("/status")
async def status():
    body = await _health_payload()
    body["hostname"] = socket.gethostname()
    body["total_requests"] = _total_requests
    body["requests_today"] = _requests_today

    return body


def _strip_code_fence(text: str) -> str:
    t = text.strip()
    if not t.startswith("```"):
        return t
    lines = t.split("\n")
    if len(lines) < 2:
        return t
    inner = "\n".join(lines[1:])
    if inner.rstrip().endswith("```"):
        inner = inner.rstrip()[:-3].rstrip()
    return inner


def _parse_json_loose(text: str) -> tuple[dict | list | None, str | None]:
    raw = _strip_code_fence(text.strip())
    try:
        return json.loads(raw), None
    except json.JSONDecodeError as e:
        last_err = str(e)
    m = re.search(r"[\[{]", raw)
    if not m:
        return None, last_err
    start = m.start()
    for end in range(len(raw), start, -1):
        chunk = raw[start:end]
        try:
            return json.loads(chunk), None
        except json.JSONDecodeError as err:
            last_err = str(err)
            continue
    return None, last_err


async def _ollama_chat(messages: list[dict]) -> str:
    async with httpx.AsyncClient(timeout=OLLAMA_TIMEOUT) as client:
        r = await client.post(
            f"{OLLAMA_URL}/api/chat",
            json={
                "model": OLLAMA_MODEL,
                "messages": messages,
                "stream": False,
            },
        )
        r.raise_for_status()
        data = r.json()
    msg = data.get("message") or {}
    content = msg.get("content") or ""
    return content.strip()


class HtmlToJsonBody(BaseModel):
    html: str | None = Field(default=None, description="HTML from the browser plugin")


class AskBody(BaseModel):
    question: str | None = Field(default=None, description="Question to send to the Ollama model")


@app.post("/ask")
async def ask_llm(body: AskBody):
    if not body.question or not str(body.question).strip():
        raise HTTPException(status_code=400, detail="question is required")
    t0 = time.perf_counter()
    question = str(body.question).strip()
    messages = [{"role": "user", "content": question}]
    try:
        reply = await _ollama_chat(messages)
    except httpx.HTTPStatusError as e:
        raise HTTPException(
            status_code=502,
            detail=f"ollama request failed: {e.response.status_code} {e.response.text[:500]}",
        ) from e
    except httpx.RequestError as e:
        raise HTTPException(status_code=502, detail=f"ollama unreachable: {e}") from e

    elapsed = round(time.perf_counter() - t0, 3)
    now = datetime.now(timezone.utc).isoformat()
    return {
        "datetime": now,
        "request_duration_seconds": elapsed,
        "data": {"reply": reply},
    }


@app.post("/json")
async def html_to_json(body: HtmlToJsonBody):
    if not body.html or not str(body.html).strip():
        raise HTTPException(status_code=400, detail="html is required")
    t0 = time.perf_counter()
    html = str(body.html).strip()

    template_text = json.dumps(JSON_TEMPLATE, indent=2)
    convert_prompt = (
        "You convert HTML into structured JSON only. "
        "Extract listing-related data from the HTML. "
        "Return ONLY valid JSON (no markdown, no code fences, no extra text). "
        "Use this exact schema and key names (an array of objects):\n"
        f"{template_text}\n\n"
        "If a value is missing, use an empty string for text fields and 0/0.0 for numeric fields. "
        "HTML follows:\n\n"
        f"{html}"
    )

    messages = [{"role": "user", "content": convert_prompt}]
    last_text = ""
    parsed: dict | list | None = None
    err: str | None = None

    for attempt in range(3):
        last_text = await _ollama_chat(messages)
        parsed, err = _parse_json_loose(last_text)
        if parsed is not None:
            break
        fix_prompt = (
            "Your previous reply was not valid JSON. Reply with ONLY corrected valid JSON — "
            "no markdown fences, no commentary. Parse error or issue: "
            f"{err or 'invalid_json'}. Previous reply:\n{last_text}"
        )
        messages = [{"role": "user", "content": fix_prompt}]

    elapsed = round(time.perf_counter() - t0, 3)
    now = datetime.now(timezone.utc).isoformat()

    if parsed is None:
        raise HTTPException(
            status_code=502,
            detail={
                "datetime": now,
                "request_duration_seconds": elapsed,
                "error": "ollama did not return valid JSON after retries",
                "last_raw": last_text[:4000],
            },
        )

    return {
        "datetime": now,
        "request_duration_seconds": elapsed,
        "data": parsed,
    }
