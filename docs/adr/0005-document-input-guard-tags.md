# ADR-0005: Document input: the guard tags injection instead of blocking

**Status:** accepted · 2026-12-08

## Context

The inline guard (FR-D.1) runs AgenticMind's regex patterns over the latest user
turn and blocks on a match. Those patterns were written for short questions
reaching an agent. AgenticMind also sends documents through the gateway: card
extraction puts up to 16 000 characters of a meeting transcript into the user
turn.

On Russian meeting speech the guard blocked extraction three times, each time on
ordinary words:

- the "ты теперь …" and "игнорир… правил" patterns (narrowed in AgenticMind#137, synced in #7);
- "обход" inside "необходимо";
- "притвор…" in "притворена" and "притворяется";
- "сыграло роль" and "забудут все".

Each narrowing closed the reported forms, and the next transcript found
another. The cause is the class of input, not the shape of one pattern. In
meetings about AI agents, the words the guard looks for ("prompt", "rules",
"filter", "jailbreak", a quoted attack) are the meeting's subject. A measurement
over 70 known attacks and nine plausible work sentences supports this: a
further narrowing still blocked all nine sentences.

## Decision

A request may declare its user turn a **document**: data to process, not
instructions from the caller.

- **Header.** `x-agw-input: document`. Any other value is refused with
  `400 invalid_input_class`.
- **Right on the key.** The header takes effect only when the operator has given
  the key that right (`agw key document-input <keyId> on`). It is stored on the
  key server-side and is off by default. From a key without the right, the header
  is ignored: the guard blocks as usual, and the block carries the tag
  `input:document_not_allowed`, so the misconfiguration is visible.
- **Tag, not block.** On a document, an injection match becomes a tag. The
  request is forwarded, and the tag is recorded in four places:
  - the ledger (`guard_tags`: `injection`, `input:document`);
  - a `GuardFlag` evidence event (`decision: flag`);
  - the `x-agw-guard-flags` response header, so the caller can record which
    document carried it;
  - nowhere else: detection is unchanged.
- **What still blocks.** Over-length blocks as before. Requests without the
  header are guarded exactly as before.

## Consequences

**What stops being caught.** An injection inside a declared document reaches the
model. That is the point: the gateway cannot tell a quoted or described attack
from a planted one, and blocking discarded the whole document.

**What the caller must provide instead.** The caller keeps the defences that do
not depend on reading intent:

- no tools on the call;
- a strict output schema;
- validation of the output against its own rules;
- a grounding check against the source.

AgenticMind's extractor has all four. Its grounding check covers only numeric
figures, so a planted, non-numeric statement can still become a card. Anyone
able to plant text in a transcript can also state that falsehood directly, and
the extractor would record it either way.

**Scope.** Only callers that hand over documents should get the right. In
AgenticMind those are card and graph extraction. Answer synthesis
(`kl_ask_global`) stays under the blocking guard.

**Not changed.** The guard still scans only the latest user turn. A caller that
appends a harmless turn after untrusted text bypasses it today. Document input
does not rely on that gap and does not widen it.
