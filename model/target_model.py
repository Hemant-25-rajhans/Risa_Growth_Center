# Slide 1 target model: sponsorship CASH COLLECTED BEFORE THE FEST (Chennai, next edition).
# Rates are taken from the provided dataset where it has evidence, haircut for small-sample optimism,
# and from the Shaastra experience where the dataset is silent. Every input is labelled.
segs = [
 # name, prospects(base,stretch), p_meet, p_proposal|meet, p_sign|proposal(base,stretch), avg_deal(base,stretch), cash_share, prefest_share(base,stretch), source note
 ("Renewals: last year's partners", (24, 24), 1.00, 1.00, (0.65, 0.75), (100000, 115000), 0.85, (0.80, 0.90), "pool = 24 confirmed partners in data; overall renewal rate 65% base / 75% stretch (Shaastra experience); deal +15% upsell in stretch; in-kind share 15%"),
 ("Warm intros (sponsor referrals + alumni)", (15, 25), 0.80, 0.75, (0.70, 0.80), (98000, 105000), 0.90, (0.80, 0.90), "data: 8 touched -> 8 meetings -> 9 opps -> 8 won (89%); haircut; Shaastra: alumni help is low, no faculty channel"),
 ("Creator & community referrals", (25, 40), 0.79, 0.60, (0.75, 0.85), (87000, 95000), 0.90, (0.80, 0.90), "data: 19 -> 15 meetings (79%) -> 9 opps (60%) -> 9 won"),
 ("Inbound partner form", (20, 35), 0.76, 0.54, (0.80, 0.90), (96000, 100000), 0.85, (0.80, 0.90), "data: 17 -> 13 meetings (76%) -> 7 opps (54%) -> 7 won"),
 ("PSU / bank early track", (10, 15), 0.60, 0.70, (0.35, 0.45), (250000, 300000), 1.00, (0.40, 0.60), "not in data; Shaastra: PSUs/banks sign big but pay late; start April"),
 ("Cold email / LinkedIn (capped test)", (40, 40), 0.13, 0.75, (0.00, 0.08), (90000, 90000), 0.90, (0.80, 0.80), "data: 128 cold brands -> 17 meetings (13%) -> 23 opps -> 0 won"),
]
def run(i):
    rows=[]; T=dict(prospects=0,meetings=0,proposals=0,signed=0,signed_val=0,cash_val=0,prefest=0)
    for n,pr,pm,pp,ps,ad,cs,pf,src in segs:
        P=pr[i]; M=P*pm; Pr=M*pp; S=Pr*ps[i]; V=S*ad[i]; C=V*cs; F=C*pf[i]
        rows.append((n,P,M,Pr,S,V,C,F))
        for k,v in zip(T,(P,M,Pr,S,V,C,F)): T[k]+=v
    return rows,T
for i,name in enumerate(["BASE","STRETCH"]):
    rows,T=run(i)
    print(f"\n{name}")
    print(f"{'segment':42}{'prosp':>6}{'meet':>6}{'prop':>6}{'signed':>7}{'signedL':>9}{'cashL':>7}{'prefestL':>9}")
    for n,P,M,Pr,S,V,C,F in rows: print(f"{n:42}{P:6.0f}{M:6.1f}{Pr:6.1f}{S:7.1f}{V/1e5:9.2f}{C/1e5:7.2f}{F/1e5:9.2f}")
    print(f"{'TOTAL':42}{T['prospects']:6.0f}{T['meetings']:6.1f}{T['proposals']:6.1f}{T['signed']:7.1f}{T['signed_val']/1e5:9.2f}{T['cash_val']/1e5:7.2f}{T['prefest']/1e5:9.2f}")
    print(f"pre-fest collection of cash value: {T['prefest']/T['cash_val']:.0%}; meetings capacity check: {T['meetings']:.0f} meetings vs 4 owners x 3/week x 12 weeks = 144")
print("\nDATA BASELINE (CampusFest 2025 as-is): 24 partnerships, 22.4L signed, 20.0L cash value, 14.2L collected pre-fest (simulated 71%)")
