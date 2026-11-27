"""Build seed JSON for the RISA Growth Center from the provided Sponsor Dataset.

Source tables are copied as-is after removing exact import-retry duplicates (same stable ID).
Tables that do NOT exist in the source (payment terms, receipts, campaign budgets, cash target,
starter tasks) are generated here from explicitly stated assumptions and flagged is_simulated /
source='assumption' so the dashboard and the AI copilot can always tell sourced facts from assumptions.

Usage: python3 -I build_seed.py <Sponsor_Dataset.xlsx> <out_dir>
"""
import json, os, random, sys
from datetime import datetime, timedelta
import pandas as pd

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
x = pd.ExcelFile(SRC)
IST = "+05:30"
FEST_START = datetime(2025, 4, 12, 10, 0)
BALANCE_DUE = datetime(2025, 4, 10, 18, 0)   # assumption: balance due 2 days before fest
DATA_END = datetime(2025, 4, 20, 23, 59)


def ts(v):
    if v is None or (isinstance(v, float) and pd.isna(v)) or pd.isna(v):
        return None
    return pd.Timestamp(v).strftime("%Y-%m-%dT%H:%M:%S") + IST


def clean(sheet, id_col):
    d = x.parse(sheet)
    n = len(d)
    d = d.drop_duplicates()
    assert not d[id_col].duplicated().any(), f"{sheet}: conflicting duplicate ids"
    print(f"{sheet}: {n} rows -> {len(d)} after removing exact import-retry duplicates")
    return d


def rows(df, mapping, ts_cols=()):
    out = []
    for _, r in df.iterrows():
        o = {}
        for dst, src in mapping.items():
            v = r[src]
            if dst in ts_cols:
                v = ts(v)
            elif isinstance(v, float) and pd.isna(v):
                v = None
            elif hasattr(v, "item"):
                v = v.item()
            o[dst] = v
        out.append(o)
    return out


seed = {}

brands = clean("Brands", "brand_id")
seed["brands"] = rows(brands, {k: k for k in ["brand_id", "brand_name", "industry", "owner_id", "owner_name", "created_at"]}, {"created_at"})

contacts = clean("Sponsor contacts", "contact_id")
seed["contacts"] = rows(contacts, {k: k for k in ["contact_id", "contact_name", "job_title", "brand_id", "created_at"]}, {"created_at"})

camps = x.parse("Sponsor campaigns")
# Campaign budgets are NOT in the source data. Assumed tooling / incentive costs for a student-run fest.
BUDGET = {  # campaign_id: (budget, spent_to_date, basis)
    "SC01": (6000, 6000, "Email tool + list cleaning (assumption)"),
    "SC02": (10000, 7500, "Alumni / partner meetups and travel (assumption)"),
    "SC03": (12000, 12000, "LinkedIn Sales Navigator, 2 seats x 2 months (assumption)"),
    "SC04": (8000, 6500, "Partner page + promoted posts (assumption)"),
    "SC05": (25000, 18000, "Creator referral thank-you fees (assumption)"),
    "SC06": (3000, 2500, "Email follow-ups (assumption)"),
}
seed["sponsor_campaigns"] = []
for r in rows(camps, {k: k for k in ["sponsor_campaign_id", "campaign_name", "channel", "objective", "audience", "owner_id", "owner_name", "planned_start_at", "planned_end_at", "created_at"]}, {"planned_start_at", "planned_end_at", "created_at"}):
    b, s, basis = BUDGET[r["sponsor_campaign_id"]]
    r.update(status="active", budget_inr=b, spent_inr=s, budget_source="assumption", notes=basis)
    seed["sponsor_campaigns"].append(r)

si = clean("Sponsor interactions", "interaction_id")
seed["interactions"] = rows(si, {"interaction_id": "interaction_id", "attempt_id": "attempt_id", "origin_interaction_id": "origin_interaction_id", "brand_id": "brand_id", "contact_id": "contact_id", "sponsor_campaign_id": "sponsor_campaign_id", "owner_id": "owner_id", "channel": "channel", "event_type": "event_type", "outcome": "outcome", "summary": "summary", "occurred_at": "occurred_at"}, {"occurred_at"})

bq = clean("Brand qualification", "history_id")
seed["brand_qualification"] = rows(bq, {k: k for k in ["history_id", "brand_id", "qualification_status", "reason", "sponsor_campaign_id", "effective_at"]}, {"effective_at"})

po = clean("Partner opportunities", "opportunity_id")
seed["opportunities"] = rows(po, {k: k for k in ["opportunity_id", "opportunity_name", "brand_id", "primary_contact_id", "sponsor_campaign_id", "support_type", "created_at"]}, {"created_at"})

oh = clean("Opportunity history", "history_id")
seed["opportunity_history"] = [dict(r, source="source_data") for r in rows(oh, {k: k for k in ["history_id", "opportunity_id", "brand_id", "stage", "proposed_value_inr", "confirmed_value_inr", "owner_id", "owner_name", "effective_at"]}, {"effective_at"})]

act = clean("Sponsor activations", "activation_id")
seed["activations"] = rows(act, {k: k for k in ["activation_id", "brand_id", "opportunity_id", "attendee_campaign_id", "attendee_campaign_name", "activation_note", "linked_at"]}, {"linked_at"})

team = {}
for df in (brands, oh, camps):
    for _, r in df[["owner_id", "owner_name"]].drop_duplicates().iterrows():
        team[r.owner_id] = r.owner_name
seed["team"] = [{"owner_id": k, "owner_name": v} for k, v in sorted(team.items())]

# ---- Targets: two source versions + one clearly-labelled cash goal (assumption) ----
tg = x.parse("Targets")
seed["targets"] = []
for _, r in tg.iterrows():
    seed["targets"].append({"effective_at": ts(r.effective_at), "qualified_brands_goal": int(r.qualified_brands_goal), "confirmed_partnerships_goal": int(r.confirmed_partnerships_goal), "cash_collected_goal_inr": None, "signed_value_goal_inr": None, "target_version": r.target_version, "source": "source_data"})
# Assumption: 28 partnerships x avg confirmed value (~INR 93k) = ~26L signed; cash deals ~83% of value;
# goal = 80% of cash value collected before the fest (Shaastra MoU practice: 50-75% advance accepted, 100% preferred).
seed["targets"].append({"effective_at": "2025-03-15T09:00:01" + IST, "qualified_brands_goal": 55, "confirmed_partnerships_goal": 28, "cash_collected_goal_inr": 1750000, "signed_value_goal_inr": 2600000, "target_version": "Cash collection plan (assumption)", "source": "assumption"})

# ---- Simulated payment terms and receipts for confirmed CASH deals ----
lo = oh.sort_values("effective_at").groupby("opportunity_id").tail(1).merge(po[["opportunity_id", "support_type", "sponsor_campaign_id"]], on="opportunity_id")
first_conf = oh[oh.stage == "partner_confirmed"].groupby("opportunity_id").effective_at.min()
conf = lo[lo.stage == "partner_confirmed"].copy()
# Behaviour assumptions by originating channel (from the Shaastra brief: retained/warm sponsors get less
# follow-up and pay later; new inbound sponsors pay advances reliably).
BEHAVIOUR = {  # p_advance_on_time, p_balance_before_fest
    "SC02": (0.75, 0.40),   # warm / retained-style introductions
    "SC05": (0.85, 0.55),   # creator referrals
    "SC04": (0.90, 0.70),   # new inbound
}
rng = random.Random(42)
sched, recv = [], []
for _, r in conf.sort_values("opportunity_id").iterrows():
    if r.support_type != "cash":
        continue
    c = first_conf[r.opportunity_id].to_pydatetime()
    val = int(r.confirmed_value_inr)
    adv = val // 2
    bal = val - adv
    adv_due = min(c + timedelta(days=14), BALANCE_DUE)
    sched += [
        {"schedule_id": f"PS-{r.opportunity_id}-A", "opportunity_id": r.opportunity_id, "tranche": "advance", "amount_due_inr": adv, "due_at": ts(adv_due), "is_simulated": True, "note": "Assumed MoU term: 50% advance within 14 days of confirmation"},
        {"schedule_id": f"PS-{r.opportunity_id}-B", "opportunity_id": r.opportunity_id, "tranche": "balance", "amount_due_inr": bal, "due_at": ts(BALANCE_DUE), "is_simulated": True, "note": "Assumed MoU term: balance due 2 days before the fest"},
    ]
    p_adv, p_bal = BEHAVIOUR.get(r.sponsor_campaign_id, (0.8, 0.5))
    # advance
    if rng.random() < p_adv:
        paid = c + timedelta(days=rng.randint(3, 14))
    else:
        paid = c + timedelta(days=rng.randint(18, 40))
    paid = paid.replace(hour=15, minute=0)
    if paid <= DATA_END:
        recv.append({"payment_id": f"PR-{r.opportunity_id}-A", "opportunity_id": r.opportunity_id, "amount_inr": adv, "received_at": ts(paid), "method": "bank_transfer", "is_simulated": True, "note": "Simulated receipt (advance)"})
    # balance
    if rng.random() < p_bal:
        paid = min(BALANCE_DUE - timedelta(days=rng.randint(0, 6)), max(paid, c) + timedelta(days=rng.randint(5, 20)))
        paid = paid.replace(hour=15, minute=0)
        recv.append({"payment_id": f"PR-{r.opportunity_id}-B", "opportunity_id": r.opportunity_id, "amount_inr": bal, "received_at": ts(paid), "method": "bank_transfer", "is_simulated": True, "note": "Simulated receipt (balance)"})
    elif rng.random() < 0.5:  # pays after the fest, inside the data window
        paid = datetime(2025, 4, 14, 15) + timedelta(days=rng.randint(0, 6))
        recv.append({"payment_id": f"PR-{r.opportunity_id}-B", "opportunity_id": r.opportunity_id, "amount_inr": bal, "received_at": ts(paid), "method": "bank_transfer", "is_simulated": True, "note": "Simulated receipt (balance, after fest)"})
seed["payment_schedule"] = sched
seed["payments_received"] = recv

seed["tasks"] = [
    {"task_id": "TK-SEED-01", "title": "Weekly receivables review with Fin", "description": "Walk through every confirmed deal with an unpaid tranche; agree owner + next date.", "owner_name": "Kabir Shah", "due_at": "2025-03-21", "status": "done", "priority": "high", "related_type": "none", "related_id": None, "created_by": "user", "rationale": "Starter task (demo seed)"},
    {"task_id": "TK-SEED-02", "title": "Ask Beardo for activation brief", "description": "Confirm Creator Partners activation deliverables before balance invoice.", "owner_name": "Riya Kapoor", "due_at": "2025-03-25", "status": "in_progress", "priority": "medium", "related_type": "opportunity", "related_id": "O001", "created_by": "user", "rationale": "Starter task (demo seed)"},
    {"task_id": "TK-SEED-03", "title": "Decide whether to keep LinkedIn outreach", "description": "Brand Leader LinkedIn has open opportunities but no confirmed deal yet. Review before renewing Sales Navigator.", "owner_name": "Riya Kapoor", "due_at": "2025-03-28", "status": "todo", "priority": "medium", "related_type": "campaign", "related_id": "SC03", "created_by": "user", "rationale": "Starter task (demo seed)"},
]

for k, v in seed.items():
    with open(os.path.join(OUT, f"{k}.json"), "w") as f:
        json.dump(v, f, indent=0, default=str)
print({k: len(v) for k, v in seed.items()})
cash_val = sum(s["amount_due_inr"] for s in sched)
pre = sum(p["amount_inr"] for p in recv if p["received_at"] < "2025-04-12")
print(f"cash deal value {cash_val}, simulated received before fest {pre} ({pre/cash_val:.0%}), total received by data end {sum(p['amount_inr'] for p in recv)}")
