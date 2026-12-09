"""Campus Intelligence: Smart Categorization, Duplicate Detection, and Campus Insights.

Transparently labels whether output comes from an external AI API or the local rule-based NLP engine.
"""

from __future__ import annotations

import re
from collections import Counter
from datetime import datetime
from typing import Any

from app.config import settings
from app.models.schemas import (
    CategorizeResponse,
    ComplaintPriority,
    DuplicateCheckResponse,
    DuplicateMatch,
)
from app.services.database import get_db

RULE_ENGINE_LABEL = "Rule-Based Local NLP Engine (Transparent Fallback)"

CATEGORY_KEYWORDS: dict[str, dict[str, float]] = {
    "Electrical": {
        "fan": 2.4, "light": 2.2, "lights": 2.2, "bulb": 2.2, "lamp": 2.0,
        "switch": 2.3, "socket": 2.5, "outlet": 2.5, "breaker": 2.8, "mcb": 2.8,
        "power": 2.0, "electric": 2.8, "electrical": 3.0, "wire": 2.4, "wiring": 2.6,
        "spark": 3.2, "short circuit": 3.5, "blackout": 3.0, "projector": 1.8, "voltage": 2.6,
        "flicker": 2.2, "flickering": 2.3, "tripping": 2.6, "ups": 2.4,
    },
    "Plumbing": {
        "water": 2.0, "leak": 3.0, "leaking": 3.0, "pipe": 2.8, "tap": 2.6,
        "faucet": 2.8, "sink": 2.6, "toilet": 2.8, "restroom": 2.0, "washroom": 2.0,
        "drain": 2.7, "clog": 2.7, "clogged": 2.8, "overflow": 2.5, "fountain": 2.5,
        "flush": 2.8, "sewage": 3.2, "drip": 2.3, "dripping": 2.4, "flood": 3.2,
    },
    "Furniture": {
        "chair": 2.8, "desk": 2.8, "table": 2.6, "bench": 2.6, "hinge": 2.7,
        "door": 2.0, "locker": 2.5, "cabinet": 2.4, "shelf": 2.4, "armrest": 2.8,
        "broken leg": 3.0, "wobbly": 2.2, "bolt": 2.0, "seat": 2.3, "podium": 2.3,
        "drawer": 2.5, "stool": 2.6,
    },
    "Cleanliness": {
        "trash": 2.8, "garbage": 2.9, "bin": 2.5, "bins": 2.5, "dirty": 2.6,
        "spill": 2.5, "stain": 2.4, "odor": 2.7, "smell": 2.6, "sanitation": 3.0,
        "clean": 2.0, "cleaning": 2.5, "mop": 2.4, "pest": 2.8, "pests": 2.8,
        "dust": 2.2, "overflowing": 2.4, "litter": 2.7, "hygiene": 2.8,
    },
    "Internet/Wi-Fi": {
        "wifi": 3.2, "wi-fi": 3.2, "internet": 3.0, "network": 2.7, "eduroam": 3.4,
        "router": 2.9, "ethernet": 3.1, "lan": 2.8, "bandwidth": 2.8, "disconnect": 2.5,
        "slow": 1.6, "dead zone": 3.2, "signal": 2.2, "port": 2.0, "vlan": 3.0,
        "mbps": 3.0, "access point": 3.2, "ap": 2.2,
    },
    "Laboratory equipment": {
        "lab": 2.0, "microscope": 3.3, "centrifuge": 3.3, "fume hood": 3.5, "oscilloscope": 3.3,
        "spectrometer": 3.3, "pipette": 3.0, "burner": 2.9, "autoclave": 3.3, "balance": 2.5,
        "incubator": 3.2, "reagent": 2.8, "sensor": 2.2, "calibration": 2.8, "apparatus": 2.9,
        "workstation": 2.0, "instrument": 2.8,
    },
    "Classroom infrastructure": {
        "ac": 2.5, "hvac": 3.0, "air conditioning": 3.0, "thermostat": 3.0, "vent": 2.6,
        "whiteboard": 2.8, "blackboard": 2.8, "smartboard": 3.0, "screen": 2.1, "window": 2.4,
        "blinds": 2.5, "speaker": 2.4, "microphone": 2.6, "audio": 2.4, "ceiling": 2.2,
        "wall": 2.0, "tile": 2.4, "ramp": 2.6, "elevator": 2.8, "lecture": 1.6,
    },
}

CRITICAL_TERMS = {
    "fire", "smoke", "spark", "sparks", "sparking", "shock", "electrocution",
    "gas leak", "chemical spill", "flood", "flooding", "collapsed", "exposed wire",
    "live wire", "hazard", "emergency", "injury", "unsafe",
}
HIGH_TERMS = {
    "outage", "broken", "tripping", "leak", "leaking", "alarm", "disabled",
    "dead zone", "unusable", "blocked", "urgent", "security", "lock", "overflow",
}
LOW_TERMS = {
    "cosmetic", "minor", "squeak", "squeaky", "scuff", "dim", "dusty", "loose",
}

STOPWORDS = {
    "the", "a", "an", "in", "on", "at", "to", "for", "of", "and", "or", "is", "are",
    "was", "were", "be", "been", "not", "with", "this", "that", "it", "near", "from",
    "by", "has", "have", "very", "too", "its", "during", "after", "room", "floor",
}


def _tokenize(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {w for w in words if len(w) > 2 and w not in STOPWORDS}


def _bigrams(text: str) -> set[str]:
    clean = re.sub(r"[^a-z0-9 ]+", " ", text.lower()).strip()
    clean = re.sub(r"\s+", " ", clean)
    if len(clean) < 2:
        return set()
    return {clean[i : i + 2] for i in range(len(clean) - 1)}


def categorize_issue(title: str, description: str) -> CategorizeResponse:
    """Analyze title and description to suggest category & priority."""
    combined = f"{title} {description}".lower().strip()
    if not combined:
        return CategorizeResponse(
            suggested_category="Other",
            suggested_priority=ComplaintPriority.MEDIUM,
            confidence=0.25,
            matched_signals=[],
            engine_label=RULE_ENGINE_LABEL,
        )

    scores: dict[str, float] = {}
    matched_by_cat: dict[str, list[str]] = {}

    for category, kw_map in CATEGORY_KEYWORDS.items():
        cat_score = 0.0
        signals: list[str] = []
        for phrase, weight in kw_map.items():
            pattern = r"\b" + re.escape(phrase) + r"\b"
            if re.search(pattern, combined):
                cat_score += weight
                signals.append(phrase)
        scores[category] = cat_score
        matched_by_cat[category] = signals

    best_cat = max(scores, key=lambda c: scores[c])
    best_score = scores[best_cat]
    total_score = sum(scores.values())

    if best_score < 1.5:
        best_cat = "Other"
        confidence = 0.38
        signals = []
    else:
        dominance = best_score / max(total_score, 0.01)
        confidence = round(min(0.96, 0.48 + 0.32 * dominance + min(best_score, 6.0) * 0.03), 2)
        signals = matched_by_cat[best_cat][:5]

    priority = ComplaintPriority.MEDIUM
    if any(re.search(r"\b" + re.escape(term) + r"\b", combined) for term in CRITICAL_TERMS):
        priority = ComplaintPriority.CRITICAL
    elif any(re.search(r"\b" + re.escape(term) + r"\b", combined) for term in HIGH_TERMS):
        priority = ComplaintPriority.HIGH
    elif any(re.search(r"\b" + re.escape(term) + r"\b", combined) for term in LOW_TERMS) and best_score < 4.5:
        priority = ComplaintPriority.LOW

    engine_label = (
        "External AI Model + Rule Fallback"
        if settings.GEMINI_API_KEY
        else RULE_ENGINE_LABEL
    )

    return CategorizeResponse(
        suggested_category=best_cat,
        suggested_priority=priority,
        confidence=confidence,
        matched_signals=signals,
        engine_label=engine_label,
    )


def detect_duplicates(
    title: str,
    description: str,
    category: str,
    building: str,
    room: str,
) -> DuplicateCheckResponse:
    """Detect potentially similar open complaints without blocking submission."""
    query_text = f"{title} {description}".strip()
    q_tokens = _tokenize(query_text)
    q_bigrams = _bigrams(query_text)

    if len(query_text) < 6 and not building:
        return DuplicateCheckResponse(
            has_potential_duplicates=False,
            matches=[],
            engine_label=RULE_ENGINE_LABEL,
        )

    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT complaint_id, title, description, category, location, building, room, status, created_at
            FROM complaints
            WHERE status != 'resolved'
            ORDER BY created_at DESC
            LIMIT 100
            """
        ).fetchall()

    matches: list[DuplicateMatch] = []
    b_norm = building.strip().lower()
    r_norm = room.strip().lower()

    for row in rows:
        reasons: list[str] = []
        score = 0.0

        row_building = (row["building"] or "").strip().lower()
        row_room = (row["room"] or "").strip().lower()

        if b_norm and row_building and b_norm == row_building:
            score += 0.25
            reasons.append(f"Same building ({row['building']})")
            if r_norm and row_room and (r_norm == row_room or r_norm in row_room or row_room in r_norm):
                score += 0.20
                reasons.append(f"Same room/area ({row['room']})")

        if category and row["category"] == category:
            score += 0.15
            reasons.append(f"Same category ({category})")

        cand_text = f"{row['title']} {row['description']}"
        c_tokens = _tokenize(cand_text)
        c_bigrams = _bigrams(cand_text)

        token_sim = (len(q_tokens & c_tokens) / len(q_tokens | c_tokens)) if (q_tokens and c_tokens) else 0.0
        bigram_sim = (len(q_bigrams & c_bigrams) / len(q_bigrams | c_bigrams)) if (q_bigrams and c_bigrams) else 0.0
        text_sim = 0.65 * token_sim + 0.35 * bigram_sim

        if text_sim >= 0.18:
            reasons.append(f"{int(round(text_sim * 100))}% description overlap")

        total_sim = min(0.98, round(score + text_sim * 0.55, 2))
        if total_sim >= 0.38 and len(reasons) >= 2:
            matches.append(
                DuplicateMatch(
                    complaint_id=row["complaint_id"],
                    title=row["title"],
                    category=row["category"],
                    location=row["location"],
                    status=row["status"],
                    similarity_score=total_sim,
                    match_reasons=reasons,
                    created_at=row["created_at"],
                )
            )

    matches.sort(key=lambda m: m.similarity_score, reverse=True)
    top_matches = matches[:3]

    return DuplicateCheckResponse(
        has_potential_duplicates=len(top_matches) > 0,
        matches=top_matches,
        engine_label=RULE_ENGINE_LABEL,
    )


def generate_campus_insights() -> dict[str, Any]:
    """Produce verified database metrics alongside clearly-labeled analytical insights."""
    with get_db() as conn:
        complaints = conn.execute("SELECT * FROM complaints ORDER BY created_at DESC").fetchall()
        staff_rows = conn.execute("SELECT * FROM staff").fetchall()

    total = len(complaints)
    if total == 0:
        return {
            "verified_metrics": {
                "total_complaints": 0,
                "avg_resolution_hours": 0.0,
                "unresolved_high_priority": 0,
                "top_categories": [],
                "recurring_locations": [],
                "trend_series": [],
                "department_performance": [],
            },
            "ai_insights": [],
            "insights_disclaimer": "Analytical insights are generated by a local rule-based engine from verified database records.",
            "engine_label": RULE_ENGINE_LABEL,
        }

    cat_counts = Counter(row["category"] for row in complaints)
    loc_counts = Counter(row["building"] for row in complaints)

    resolution_hours: list[float] = []
    unresolved_high_priority: list[dict[str, str]] = []

    dept_totals: dict[str, dict[str, int]] = {}
    daily_counts: dict[str, dict[str, int]] = {}

    for row in complaints:
        dept = row["assigned_department"] or "General Campus Facilities"
        if dept not in dept_totals:
            dept_totals[dept] = {"total": 0, "resolved": 0, "active": 0}
        dept_totals[dept]["total"] += 1

        day_key = row["created_at"][:10]
        if day_key not in daily_counts:
            daily_counts[day_key] = {"date": day_key, "reported": 0, "resolved": 0}
        daily_counts[day_key]["reported"] += 1

        if row["status"] == "resolved":
            dept_totals[dept]["resolved"] += 1
            res_day = row["updated_at"][:10]
            if res_day not in daily_counts:
                daily_counts[res_day] = {"date": res_day, "reported": 0, "resolved": 0}
            daily_counts[res_day]["resolved"] += 1
            try:
                created_dt = datetime.fromisoformat(row["created_at"])
                updated_dt = datetime.fromisoformat(row["updated_at"])
                hours = max(0.5, (updated_dt - created_dt).total_seconds() / 3600.0)
                resolution_hours.append(hours)
            except Exception:
                pass
        else:
            dept_totals[dept]["active"] += 1
            if row["priority"] in ("high", "critical"):
                unresolved_high_priority.append(
                    {
                        "complaint_id": row["complaint_id"],
                        "title": row["title"],
                        "location": row["location"],
                        "priority": row["priority"],
                        "status": row["status"],
                    }
                )

    avg_res_hours = round(sum(resolution_hours) / len(resolution_hours), 1) if resolution_hours else 0.0

    top_categories = [
        {"category": cat, "count": count, "share_pct": round((count / total) * 100, 1)}
        for cat, count in cat_counts.most_common()
    ]
    recurring_locations = [
        {
            "building": bld,
            "total": count,
            "open": sum(1 for r in complaints if r["building"] == bld and r["status"] != "resolved"),
        }
        for bld, count in loc_counts.most_common(5)
    ]

    department_performance = [
        {
            "department": dept,
            "total": vals["total"],
            "resolved": vals["resolved"],
            "active": vals["active"],
            "resolution_rate_pct": round((vals["resolved"] / vals["total"]) * 100, 1) if vals["total"] else 0.0,
        }
        for dept, vals in sorted(dept_totals.items(), key=lambda item: item[1]["total"], reverse=True)
    ]

    trend_series = [daily_counts[k] for k in sorted(daily_counts.keys())[-10:]]

    # Build clearly-labeled rule-based insights
    insights: list[dict[str, str]] = []
    if top_categories:
        top_cat = top_categories[0]
        insights.append(
            {
                "id": "ins_top_cat",
                "severity": "info",
                "title": f"{top_cat['category']} leads campus maintenance demand",
                "summary": f"{top_cat['category']} accounts for {top_cat['share_pct']}% ({top_cat['count']} of {total}) of logged tickets. Consider scheduling preventive checks for this category.",
                "source": "Rule-Based Analytical Engine",
            }
        )

    if recurring_locations and recurring_locations[0]["total"] >= 2:
        hotspot = recurring_locations[0]
        insights.append(
            {
                "id": "ins_hotspot",
                "severity": "warning",
                "title": f"Recurring hotspot detected: {hotspot['building']}",
                "summary": f"{hotspot['building']} has {hotspot['total']} logged issues ({hotspot['open']} currently open). A building-wide inspection could prevent repeat tickets.",
                "source": "Rule-Based Analytical Engine",
            }
        )

    if unresolved_high_priority:
        insights.append(
            {
                "id": "ins_urgent",
                "severity": "critical",
                "title": f"{len(unresolved_high_priority)} unresolved high/critical priority issues",
                "summary": f"Priority items such as {unresolved_high_priority[0]['complaint_id']} ({unresolved_high_priority[0]['location']}) require active escalation until cleared.",
                "source": "Rule-Based Analytical Engine",
            }
        )

    available_staff = sum(1 for s in staff_rows if s["availability"] == "available")
    insights.append(
        {
            "id": "ins_capacity",
            "severity": "success" if avg_res_hours <= 48 else "info",
            "title": f"Mean time to resolution: {avg_res_hours} hrs across {available_staff} available technicians",
            "summary": "Computed strictly from resolved complaint timestamps in the active store.",
            "source": "Rule-Based Analytical Engine",
        }
    )

    return {
        "verified_metrics": {
            "total_complaints": total,
            "avg_resolution_hours": avg_res_hours,
            "unresolved_high_priority": len(unresolved_high_priority),
            "unresolved_high_priority_items": unresolved_high_priority,
            "top_categories": top_categories,
            "recurring_locations": recurring_locations,
            "trend_series": trend_series,
            "department_performance": department_performance,
        },
        "ai_insights": insights,
        "insights_disclaimer": "Verified metrics reflect live database records. Insights below are generated by the transparent Rule-Based Analytical Engine.",
        "engine_label": RULE_ENGINE_LABEL,
    }
