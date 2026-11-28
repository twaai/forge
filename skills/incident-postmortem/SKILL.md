---
name: Incident Postmortem
description: Write a blameless incident report from a timeline, impact and root cause. Use when asked to write a postmortem, incident review, RCA, or outage summary.
---

# Incident Postmortem

The report exists to change the system, not to find someone to blame.

## Inputs to gather

- Timeline: first symptom, detection, escalation, mitigation, resolution (UTC).
- Impact: who was affected, how, for how long, how many requests or accounts.
- Error budget consumed.
- The technical chain: what failed, and why the safeguards did not catch it.

## Structure

```
# Incident: <one line>

**Severity:** <level>   **Duration:** <start> → <end> UTC   **Impact:** <numbers>

## Summary
Three sentences a reader who was not there can follow: what broke, for whom,
how long.

## Impact
Numbers, not adjectives. Requests failed, users affected, revenue, SLO burn.

## Timeline
| Time (UTC) | Event |
| --- | --- |

## Root cause
The technical chain, from trigger to impact. Say which layer failed and why
the layer below did not stop it.

## Contributing factors
The conditions that let it happen: missing test, no alert, unclear ownership,
a limit that was never raised.

## What went well
What limited the blast radius or sped up the recovery. Be specific.

## What went badly
The delays: detection, diagnosis, communication. Include the time each step
took.

## Action items
| Action | Owner | Priority | Status |
| --- | --- | --- | --- |

## Detection
How it was found, and the change that would have found it sooner.
```

## Rules

- Blameless: describe systems and decisions, not people.
- Every action item is specific, owned, and verifiable. "Improve monitoring"
  is not an action item; "alert when p99 latency exceeds 800 ms for 5 min,
  owner: platform" is.
- Distinguish the trigger from the root cause. The trigger is what set it off;
  the root cause is why the system could not survive it.
- No analysis of impact that was not measured. Say "unknown" if it is.
- Keep it to two pages. A postmortem nobody reads changes nothing.

## Output

The report in a fenced markdown block, then the three action items with the
highest impact per hour of work.
