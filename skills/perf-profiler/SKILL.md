---
name: Performance Profiler
description: Profile slow code, find the bottleneck and make it faster without changing behaviour. Use when asked to speed up a function, reduce latency, or improve throughput.
---

# Performance Profiler

Measure, change one thing, measure again. Optimising without a profile is
guessing with extra steps.

## Workflow

1. **Reproduce the slowness** with a command that runs the slow path and
   prints a time. Keep it as a benchmark you can rerun.
2. **Profile the real workload** — the profiler's own overhead matters. For
   Node: `--cpu-prof`, `--prof`, `0x`. For Python: `cProfile`, `py-spy`.
   For the browser: the Performance panel with a real recording.
3. **Read the profile top-down.** Find the dominant frame, not the first
   suspicious one. Note the split: CPU, allocation, garbage collection, I/O
   wait, lock wait.
4. **Classify the cost**: algorithmic (O(n²) over a large list), allocation
   churn, repeated I/O, unnecessary serialization, network round trip,
   lock contention, cache miss.
5. **Fix the dominant cost only.** One change, rerun the benchmark.
6. **Verify the result is the same** — same output, same side effects.

## Common wins

- Replace repeated work with a lookup map built once.
- Avoid re-allocating in a hot loop; hoist the buffer.
- Stream instead of buffering a large payload.
- Batch network calls; add a request cache with a bounded size and a TTL.
- Move work off the request path (queue, worker) when it is not needed for
  the response.
- Index the right structure; a linear scan over a collection is the most
  common hidden O(n).

## Rules

- Never trade correctness for speed without saying so: a cached value that
  can go stale is a behaviour change.
- Keep the benchmark in the repo if it is cheap and stable.
- Do not micro-optimise cold paths. If it runs once at startup, leave it.
- Report the speed-up as a number, measured before and after, with the input
  size. "Faster" is not a result.

## Output

```
Before: 2.31 s for 10k rows (profile: 71% in parseLine)
Change:  single pass, no intermediate array
After:  0.19 s for 10k rows
```
plus the behaviour check that proves the output is identical.
