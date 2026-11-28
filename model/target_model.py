# Slide 1 target model: CampusFest next edition (Chennai, 12-13 April) -
# sponsorship CASH COLLECTED BEFORE THE FEST.
#
# Layering (every input is tagged):
#   [D] CampusFest 2025 provided dataset (source data)
#   [S] Shaastra 2026 benchmark (IIT Madras tech fest, CR team records)
#   [A] assumption
#
# Business equation, per source:
#   cash before fest = prospects x meeting rate x proposal rate x win rate x avg deal
#                      x (1 - in-kind share) x share paid before the fest
# BASE    = all five bets at conservative effect inside the dataset's 12-week window (20 Jan - 10 Apr).
# STRETCH = same bets at full effect with a 5-month runway (prep in November, pitching from December).

CASH_SHARE = 0.89  # [D] 2.4L of 22.4L confirmed was in-kind -> 89% cash

segs = [
 # key, name, bet, prospects(b,s), meet, proposal|meet, win(b,s), deal(b,s), prefest WITHOUT bet 3 (b,s), WITH bet 3 (b,s), note
 ("ren", "Renewals of 2025 partners", 1, (24, 24), 1.00, 0.95, (0.50, 0.65), (93000, 107000), (0.65, 0.65), (0.80, 0.90),
  "[D] 24 partners, avg 93k; [S] Shaastra retention 48.5% -> 50% base, 65% with ROI report + multi-year MoU; "
  "[S] upgrades 166L->199.7L sheet (+20%) -> +15% deal in stretch; [S] long-standing and admin-routed sponsors paid late"),
 ("warm", "Warm intros: partners, alumni, placement cell", 2, (12, 25), 0.90, 0.85, (0.70, 0.80), (98000, 105000), (0.76, 0.76), (0.85, 0.92),
  "[D] warm intros: 9 opps -> 8 won (89%), avg 98k; haircut to 70/80; [S] high-probability Shaastra leads came via placement team"),
 ("crt", "Creator and community referrals", 2, (20, 35), 0.79, 0.60, (0.75, 0.85), (87000, 95000), (0.76, 0.76), (0.85, 0.92),
  "[D] 19 brands -> 79% meet -> 60% opp -> 9 of 9 won, avg 87k; haircut"),
 ("inb", "Inbound partner page", 5, (17, 30), 0.76, 0.54, (0.80, 0.90), (96000, 100000), (0.76, 0.76), (0.85, 0.92),
  "[D] 17 inbound -> 76% meet -> 54% opp -> 7 of 7 won, avg 96k; [A] public tiers lift volume in stretch"),
 ("rvl", "Rival-fest sponsor list (new categories)", 5, (30, 50), 0.25, 0.60, (0.25, 0.35), (90000, 100000), (0.76, 0.76), (0.85, 0.92),
  "[D] untargeted cold: 128 brands -> 13% meet -> 0 of 23 won; [S] 20 of 106 Shaastra leads high-probability (19%); "
  "[A] targeted list: 25% meet, 25-35% win"),
]
SHAASTRA_PREFEST = 1.3 / 1.7  # [S] ~1.3Cr of ~1.7Cr arrived before the fest = 76%

def run(case, bet3=True, only=None):
    i = 0 if case == "base" else 1
    T = dict(prospects=0, meetings=0, proposals=0, signed=0, signed_val=0, cash_val=0, prefest=0)
    rows = []
    for key, n, bet, pr, pm, pp, win, deal, pf0, pf1, note in segs:
        if only and key not in only: continue
        P = pr[i]; M = P*pm; Pr = M*pp; S = Pr*win[i]; V = S*deal[i]; C = V*CASH_SHARE
        F = C*(pf1[i] if bet3 else pf0[i])
        rows.append((key, n, bet, P, M, Pr, S, V, C, F))
        for k, v in zip(T, (P, M, Pr, S, V, C, F)): T[k] += v
    return rows, T

if __name__ == "__main__":
    for case, weeks in (("base", 12), ("stretch", 20)):
        rows, T = run(case)
        print(f"\n{case.upper()} ({weeks} weeks, 4 owners x 3 meetings/week = {4*3*weeks} meeting capacity)")
        print(f"{'source':44}{'bet':>4}{'pros':>6}{'meet':>6}{'prop':>6}{'won':>6}{'signL':>7}{'cashL':>7}{'preL':>7}")
        for key, n, bet, P, M, Pr, S, V, C, F in rows:
            print(f"{n:44}{bet:>4}{P:6.0f}{M:6.1f}{Pr:6.1f}{S:6.1f}{V/1e5:7.2f}{C/1e5:7.2f}{F/1e5:7.2f}")
        print(f"{'TOTAL':44}{'':>4}{T['prospects']:6.0f}{T['meetings']:6.1f}{T['proposals']:6.1f}{T['signed']:6.1f}"
              f"{T['signed_val']/1e5:7.2f}{T['cash_val']/1e5:7.2f}{T['prefest']/1e5:7.2f}")
        _, T0 = run(case, bet3=False)
        print(f"share paid before fest {T['prefest']/T['cash_val']:.0%} (without bet 3: {T0['prefest']/T0['cash_val']:.0%},"
              f" Shaastra benchmark {SHAASTRA_PREFEST:.0%}); bet 3 uplift {(T['prefest']-T0['prefest'])/1e5:.2f}L (inside rows, not additive)")
        for b in (1, 2, 5):
            _, Tb = run(case, only=[s[0] for s in segs if s[2] == b])
            print(f"  bet {b}: {Tb['prefest']/1e5:.2f}L pre-fest, {Tb['meetings']:.1f} meetings")
    print("\nDATA BASELINE (CampusFest 2025 as-is): 24 partners, 22.4L confirmed (2.4L in-kind), 20.0L cash; "
          "simulated 14.2L (71%) before the fest; 26 of 58 opportunities still open at the end (14.4L proposed)")
