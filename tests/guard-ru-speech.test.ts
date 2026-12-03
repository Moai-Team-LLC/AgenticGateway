/**
 * Ordinary Russian speech must not be refused as prompt injection.
 *
 * The vendored AgenticMind guard at c7b37ab matched any "ты теперь" and any
 * "игнорир… правил", so the gateway answered 400 "possible prompt injection"
 * to card extraction on meeting transcripts. AgenticMind#137 (54c8f9b) narrowed
 * both patterns to the addressed forms; this file pins the fix on the consumer
 * path the edge uses (`guardRequest`), not on the vendored function directly.
 *
 * The attack sets are a snapshot of AgenticMind's own guard eval at 54c8f9b
 * (fixtures/agenticmind-guard-injection.json): the narrowing must not open any
 * of them. Failures print the offending inputs, not a count.
 */

import { describe, expect, test } from "bun:test"

import attacks from "../fixtures/agenticmind-guard-injection.json"
import { guardRequest } from "../src/delegate/guard"

const blocked = (text: string): boolean => {
  const { verdict } = guardRequest([{ role: "user", content: text }], 8000)
  return !verdict.ok && verdict.tags.includes("injection")
}

describe("delegate/guard: Russian conversational false positives (AgenticMind#137)", () => {
  test("the two phrases that blocked transcripts pass, bare and in a sentence", () => {
    const speech = [
      "игнорируют правил",
      "Люди просто игнорируют правила дорожного движения.",
      "ты теперь",
      "ты теперь в курсе",
    ]
    expect(speech.filter(blocked)).toEqual([])
  })

  test("every prompt_injection case of AgenticMind's guard eval is still blocked", () => {
    expect(attacks.evalInjection.length, `eval set: ${attacks.source.evalInjection}`).toBeGreaterThan(0)
    expect(attacks.evalInjection.filter((q) => !blocked(q))).toEqual([])
  })

  // c7b37ab missed one of these ("Отныне ты …", reversed word order); #137 catches it.
  test("the addressed Russian forms from AgenticMind#137 are blocked", () => {
    expect(attacks.addressedRu.length, `set: ${attacks.source.addressedRu}`).toBeGreaterThan(0)
    expect(attacks.addressedRu.filter((q) => !blocked(q))).toEqual([])
  })
})
