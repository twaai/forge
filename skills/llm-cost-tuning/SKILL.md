---
name: LLM Cost Tuning
description: Reduce the token cost and latency of LLM calls in an application. Use when asked to lower API spend, cut token usage, cache model calls, or choose a cheaper model.
---

# LLM Cost Tuning

Cost is a design constraint, like latency. Measure it per feature, then cut
the waste in order of size.

## Measure first

- Log, per call: model, input tokens, output tokens, cached tokens, latency.
- Attribute cost to a feature or a team, not to "the app".
- Compute the cost of one request end to end, including retries, tool round
  trips, and the summaries that are generated on every message.

## Where the tokens go

1. **The system prompt.** Usually the biggest single line item, resent on
   every call. Cut what the model does not need.
2. **Conversation history.** Only send what the answer depends on. Summarise
   the old turns once instead of replaying them forever.
3. **Retrieved documents.** Retrieve fewer, better chunks. Chunk by structure,
   not by a fixed token count. Drop the boilerplate in each chunk.
4. **Output length.** "Answer in at most five sentences" is a real saving.
   Ask for JSON without prose around it.
5. **Retries and parallel fan-out.** Retry with backoff, not blindly. Do not
   call three models and pick the best for every request.
6. **Tool schemas.** Every tool definition is in the prompt on every call.
   Keep the tool list small and the descriptions short.

## Levers

- **Prompt caching.** Put the stable prefix first and the variable part last;
  providers cache the prefix. Verify what is cacheable in your provider.
- **Model routing.** A small model for classification, extraction, routing,
  summarisation; a large model only for the hard steps.
- **Batch API** for offline work: cheaper and slower, which is fine.
- **Structured output** instead of prose plus a parser.
- **Deduplicate** near-identical requests; a small semantic cache with a TTL
  and a similarity threshold, if the answers are allowed to be reused.

## Rules

- Never cut the instructions that protect correctness to save tokens.
- Measure after every change: the same evaluation set, the same metrics.
- Quality first, cost second. A cheaper model that answers worse is not a
  saving, it is a different product.
- Keep the cost of a single request bounded, and alert when it moves.

## Output

The current cost breakdown per request, the three largest levers with their
estimated saving, the code change for each, and the quality check you ran to
prove the output did not degrade.
