# Financial calculation rules
Authoritative implementation: backend/app/services/recommendation/engine.py. This describes software logic, not personal financial advice.
## Calculation
Use Decimal and explicit rounding; the current code declares ROUND_HALF_UP, two/four decimal precision, default point realizability .85, GST rate .18 and fuel surcharge rate .01. These are code defaults, not universal current issuer terms; verify against applicable sources.
Separate instant discount, cashback, conservative reward value and costs (fees, surcharge, applicable tax, interest). Net benefit = eligible benefits minus incremental costs; immediate payable must not subtract deferred rewards. Show caps, minimum spend, exclusions, validity and stacking assumptions. No fabricated returns or universal eligibility.
## Example synthetic test
Purchase 1000, immediate discount 50, later cashback 20, incremental fee 10: net 60; immediate payable 960 if fee charged at checkout. Do not present as actual offer.
## Gates
Unknown terms => conditional/insufficient confidence; stale or expired terms excluded from verified rankings; preserve no-card and age-appropriate pathways. Never let sponsorship or AI override deterministic results.
