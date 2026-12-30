#!/usr/bin/env python3
"""Rank approved Mzuka FAQ entries by Kenya Google Trends interest and update the page."""

from __future__ import annotations

import argparse
import base64
from datetime import date
import html
import json
import os
from pathlib import Path
import re
import sys
import urllib.error
import urllib.request

# DataForSEO Google Trends Explore (Live) API docs:
# https://docs.dataforseo.com/v3/keywords_data/google_trends/explore/live/
# POST body: [{"keywords": [...], "location_code": 2404, "language_code": "en",
#              "time_range": "past_90_days", "type": "web"}]
# Response: tasks[0].result[0].items[] -> element with type == "google_trends_graph",
# containing "keywords": [...], "data": [{"missing_data": bool, "values": [...]}],
# and optional "averages": [...] (can be [] for single-keyword requests).
API_URL = "https://api.dataforseo.com/v3/keywords_data/google_trends/explore/live"
KENYA_LOCATION_CODE = 2404
TIME_RANGE = "past_90_days"
MAX_KEYWORDS_PER_TASK = 5
HYSTERESIS_POINTS = 10.0
TREND_MIN_SCORE = 50.0
TOP_N = 7
MIN_APPROVED = 3

ROOT = Path(__file__).resolve().parents[2]
BANK_PATH = ROOT / "Mzuka/faq/faq-bank.json"
ORDER_PATH = ROOT / "Mzuka/faq/faq-order.json"
HTML_PATH = ROOT / "Mzuka/index.html"

FAQ_RE = re.compile(r"(<!-- faq:start -->)[\s\S]*?(<!-- faq:end -->)")
LD_RE = re.compile(r"(<!-- faq-ld:start -->)[\s\S]*?(<!-- faq-ld:end -->)")


def fetch_trends_batch(keywords: list[str], auth_header: str) -> dict[str, float]:
    """Query one batch (1..5 phrases) and return mean interest (0..100) per phrase."""
    payload = json.dumps([
        {
            "keywords": keywords,
            "location_code": KENYA_LOCATION_CODE,
            "language_code": "en",
            "time_range": TIME_RANGE,
            "type": "web",
        }
    ]).encode("utf-8")

    req = urllib.request.Request(
        API_URL,
        data=payload,
        method="POST",
        headers={
            "Authorization": auth_header,
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        body = json.loads(resp.read().decode("utf-8"))

    if body.get("status_code") != 20000:
        raise RuntimeError(f"DataForSEO status {body.get('status_code')}: {body.get('status_message')}")

    tasks = body.get("tasks") or []
    if not tasks or tasks[0].get("status_code") != 20000:
        msg = tasks[0].get("status_message") if tasks else "missing task"
        raise RuntimeError(f"DataForSEO task error: {msg}")

    result = tasks[0].get("result") or []
    items = result[0].get("items") or [] if result else []
    graph = next((it for it in items if isinstance(it, dict) and it.get("type") == "google_trends_graph"), None)
    if not graph:
        return {kw: 0.0 for kw in keywords}

    graph_kws = graph.get("keywords") or keywords
    points = graph.get("data") or []
    averages = graph.get("averages") or []

    means: dict[str, float] = {}
    for idx, kw in enumerate(graph_kws):
        vals = [
            float(pt["values"][idx])
            for pt in points
            if isinstance(pt, dict)
            and not pt.get("missing_data")
            and isinstance(pt.get("values"), list)
            and idx < len(pt["values"])
            and isinstance(pt["values"][idx], (int, float))
        ]
        if not vals:
            vals = [
                float(pt["values"][idx])
                for pt in points
                if isinstance(pt, dict)
                and isinstance(pt.get("values"), list)
                and idx < len(pt["values"])
                and isinstance(pt["values"][idx], (int, float))
            ]
        if vals:
            means[kw.lower()] = sum(vals) / len(vals)
        elif idx < len(averages) and isinstance(averages[idx], (int, float)):
            means[kw.lower()] = float(averages[idx])
        else:
            means[kw.lower()] = 0.0

    return {kw: means.get(kw.lower(), 0.0) for kw in keywords}


def fetch_all_phrase_scores(phrases: list[str], login: str, password: str) -> dict[str, float]:
    """Fetch comparable 0..100 mean scores for all phrases using an anchor across batches."""
    token = base64.b64encode(f"{login}:{password}".encode("utf-8")).decode("ascii")
    auth_header = f"Basic {token}"

    unique: list[str] = []
    seen: set[str] = set()
    for p in phrases:
        clean = p.strip()
        low = clean.lower()
        if clean and low not in seen:
            seen.add(low)
            unique.append(clean)

    if not unique:
        return {}

    if len(unique) <= MAX_KEYWORDS_PER_TASK:
        raw = fetch_trends_batch(unique, auth_header)
        return {k.lower(): v for k, v in raw.items()}

    # First batch establishes the initial scale (M_0); subsequent batches include one anchor
    # phrase so every batch can be converted onto one shared 0..100 Google Trends scale.
    raw_scores: dict[str, float] = {}
    batch_scales: list[float] = []
    batch_keys: list[list[str]] = []

    first = unique[:MAX_KEYWORDS_PER_TASK]
    first_res = fetch_trends_batch(first, auth_header)
    for k, v in first_res.items():
        raw_scores[k.lower()] = v
    batch_scales.append(1.0)
    batch_keys.append([k.lower() for k in first])

    anchor = max(first, key=lambda k: first_res[k])
    if first_res[anchor] <= 0:
        anchor = ""

    idx = MAX_KEYWORDS_PER_TASK
    while idx < len(unique):
        if not anchor:
            chunk = unique[idx:idx + MAX_KEYWORDS_PER_TASK]
            idx += MAX_KEYWORDS_PER_TASK
            res = fetch_trends_batch(chunk, auth_header)
            for k, v in res.items():
                raw_scores[k.lower()] = v
            batch_scales.append(1.0)
            batch_keys.append([k.lower() for k in chunk])
            cand = max(chunk, key=lambda k: res[k])
            if res[cand] > 0:
                anchor = cand
            continue

        chunk = unique[idx:idx + (MAX_KEYWORDS_PER_TASK - 1)]
        idx += (MAX_KEYWORDS_PER_TASK - 1)
        res = fetch_trends_batch([anchor] + chunk, auth_header)
        a_cur = res.get(anchor, 0.0)
        a_base = raw_scores[anchor.lower()]
        if a_cur > 0:
            scale = a_base / a_cur
            for k in chunk:
                raw_scores[k.lower()] = res[k] * scale
            batch_scales.append(scale)
            batch_keys.append([k.lower() for k in chunk])
        else:
            # Anchor dropped to 0 because a term in this batch dwarfed it (>100x).
            # Re-base prior batches near zero and promote this batch's top phrase.
            cand = max(chunk, key=lambda k: res[k])
            for prev_group in batch_keys:
                for pk in prev_group:
                    raw_scores[pk] = 0.0
            batch_scales = [0.0 for _ in batch_scales]
            for k in chunk:
                raw_scores[k.lower()] = res[k]
            batch_scales.append(1.0)
            batch_keys.append([k.lower() for k in chunk])
            if res[cand] > 0:
                anchor = cand

    peak_scale = max(batch_scales) if batch_scales else 1.0
    if peak_scale > 1.0:
        return {k: v / peak_scale for k, v in raw_scores.items()}
    return raw_scores


def rank_with_hysteresis(
    approved: list[dict],
    scores: dict[str, float],
    prev_ids: list[str],
    prev_scores: dict[str, float],
) -> list[dict]:
    """Order entries, holding last week's relative order unless score beats by >= 10."""
    by_id = {e["id"]: e for e in approved}
    bank_pos = {e["id"]: i for i, e in enumerate(approved)}

    if not prev_ids and not prev_scores:
        return sorted(approved, key=lambda e: (-scores[e["id"]], bank_pos[e["id"]]))

    known_ids: list[str] = []
    seen: set[str] = set()
    for eid in prev_ids:
        if eid in by_id and eid not in seen:
            known_ids.append(eid)
            seen.add(eid)

    tail_known = [
        eid for eid in by_id
        if eid not in seen and eid in prev_scores
    ]
    tail_known.sort(key=lambda eid: (-float(prev_scores[eid]), bank_pos[eid]))
    known_ids.extend(tail_known)
    seen.update(tail_known)

    ordered = [by_id[eid] for eid in known_ids]

    # Swap only when the trailing entry leads the entry ahead of it by >= HYSTERESIS_POINTS.
    moved = True
    while moved:
        moved = False
        for i in range(len(ordered) - 1):
            a, b = ordered[i], ordered[i + 1]
            if scores[b["id"]] - scores[a["id"]] >= HYSTERESIS_POINTS:
                ordered[i], ordered[i + 1] = b, a
                moved = True

    new_entries = [e for e in approved if e["id"] not in seen]
    new_entries.sort(key=lambda e: (-scores[e["id"]], bank_pos[e["id"]]))
    for entry in new_entries:
        pos = next(
            (i for i, existing in enumerate(ordered) if scores[entry["id"]] > scores[existing["id"]]),
            len(ordered),
        )
        ordered.insert(pos, entry)

    return ordered


def render_faq_html(top: list[dict], scores: dict[str, float]) -> str:
    lines = []
    for idx, entry in enumerate(top):
        open_attr = " open" if idx == 0 else ""
        trend = (
            '<span class="trend">trending</span>'
            if idx < 2 and scores.get(entry["id"], 0.0) >= TREND_MIN_SCORE
            else ""
        )
        q_html = html.escape(entry["q"], quote=True)
        a_html = html.escape(entry["a"], quote=True)
        lines.append(f'        <details{open_attr} name="faq"><summary>{q_html}{trend}</summary><p>{a_html}</p></details>')
    return "\n" + "\n".join(lines) + "\n        "


def render_json_ld(top: list[dict]) -> str:
    payload = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": entry["q"],
                "acceptedAnswer": {
                    "@type": "Answer",
                    "text": entry["a"],
                },
            }
            for entry in top
        ],
    }
    encoded = json.dumps(payload, ensure_ascii=False, indent=2).replace("</", "<\\/")
    return f'\n<script type="application/ld+json">\n{encoded}\n</script>\n'


def update_html(page_text: str, faq_block: str, ld_block: str) -> str:
    if not FAQ_RE.search(page_text):
        raise RuntimeError("Missing <!-- faq:start --> / <!-- faq:end --> markers in Mzuka/index.html")
    if not LD_RE.search(page_text):
        raise RuntimeError("Missing <!-- faq-ld:start --> / <!-- faq-ld:end --> markers in Mzuka/index.html")
    updated = FAQ_RE.sub(lambda m: f"{m.group(1)}{faq_block}{m.group(2)}", page_text, count=1)
    updated = LD_RE.sub(lambda m: f"{m.group(1)}{ld_block}{m.group(2)}", updated, count=1)
    return updated


def main() -> int:
    parser = argparse.ArgumentParser(description="Rank approved FAQs by Google Trends in Kenya.")
    parser.add_argument("--dry-run", action="store_true", help="Print results without writing files.")
    args = parser.parse_args()

    bank = json.loads(BANK_PATH.read_text(encoding="utf-8"))
    approved = [e for e in bank if isinstance(e, dict) and e.get("approved") is True]
    if len(approved) < MIN_APPROVED:
        print(f"Skipping FAQ rank: {len(approved)} approved entries in {BANK_PATH.relative_to(ROOT)} (need at least {MIN_APPROVED}).")
        return 0

    prev_order = {}
    if ORDER_PATH.exists():
        prev_order = json.loads(ORDER_PATH.read_text(encoding="utf-8"))
    prev_ids = prev_order.get("ids") or []
    prev_scores = {
        k: float(v)
        for k, v in (prev_order.get("scores") or {}).items()
        if isinstance(v, (int, float))
    }

    login = os.environ.get("DATAFORSEO_LOGIN", "").strip()
    password = os.environ.get("DATAFORSEO_PASSWORD", "").strip()
    used_fallback = False

    if not login or not password:
        print("DataForSEO credentials missing; falling back to Mzuka/faq/faq-order.json.", file=sys.stderr)
        used_fallback = True
    else:
        phrases = [p for e in approved for p in (e.get("phrases") or []) if isinstance(p, str)]
        try:
            phrase_scores = fetch_all_phrase_scores(phrases, login, password)
        except (urllib.error.URLError, TimeoutError, ValueError, RuntimeError, json.JSONDecodeError) as exc:
            print(f"DataForSEO request failed ({exc}); falling back to Mzuka/faq/faq-order.json.", file=sys.stderr)
            used_fallback = True

    if used_fallback:
        if not prev_ids:
            print("No existing Mzuka/faq/faq-order.json to fall back to; leaving files unchanged.")
            return 0
        by_id = {e["id"]: e for e in approved}
        ordered = [by_id[eid] for eid in prev_ids if eid in by_id]
        seen = {e["id"] for e in ordered}
        ordered.extend(e for e in approved if e["id"] not in seen)
        scores = {e["id"]: prev_scores.get(e["id"], 0.0) for e in ordered}
        top = ordered[:TOP_N]
    else:
        scores = {
            e["id"]: round(max((phrase_scores.get(p.strip().lower(), 0.0) for p in (e.get("phrases") or [])), default=0.0), 2)
            for e in approved
        }
        ordered = rank_with_hysteresis(approved, scores, prev_ids, prev_scores)
        top = ordered[:TOP_N]

    order_data = {
        "updated": prev_order.get("updated", date.today().isoformat()) if used_fallback else date.today().isoformat(),
        "ids": [e["id"] for e in top],
        "scores": {e["id"]: scores[e["id"]] for e in ordered},
    }

    faq_block = render_faq_html(top, scores)
    ld_block = render_json_ld(top)
    page_text = HTML_PATH.read_text(encoding="utf-8")
    new_html = update_html(page_text, faq_block, ld_block)

    if args.dry_run:
        mode = "fallback" if used_fallback else "live"
        print(f"FAQ rank dry-run ({mode}, {len(approved)} approved -> top {len(top)}):")
        for idx, entry in enumerate(top, 1):
            badge = " [trending]" if idx <= 2 and scores[entry["id"]] >= TREND_MIN_SCORE else ""
            print(f"  {idx}. {entry['id']} ({scores[entry['id']]}){badge} - {entry['q']}")
        return 0

    if not used_fallback or not ORDER_PATH.exists():
        ORDER_PATH.write_text(json.dumps(order_data, indent=2) + "\n", encoding="utf-8")
    if new_html != page_text:
        HTML_PATH.write_text(new_html, encoding="utf-8")
    print(f"Updated FAQ order ({len(top)} items).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
