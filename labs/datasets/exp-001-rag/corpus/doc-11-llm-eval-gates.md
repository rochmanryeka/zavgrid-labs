# LLM Evaluation Gates & Judge Calibration in CI

## Versioned Golden Datasets
Prompt and model upgrades must never rely on ad-hoc manual spot checks. Maintain a Git-versioned golden evaluation set (`evals/golden-v1.jsonl`) containing representative production queries, adversarial edge cases, and expected rubric criteria.

## Calibrating LLM-as-a-Judge Against Human Labels
Before trusting an automated LLM judge to grade faithfulness or relevance, manually label at least 30 representative outputs (`faithful`, `partial`, `hallucinated`) and measure inter-rater agreement against the judge using **Cohen's Kappa**. Only promote a judge prompt to CI once it achieves `kappa >= 0.78` on the human calibration set.

## Automated Release Gate Rules
Run `npm run eval:gate` on every pull request touching prompts, retrieval settings, or model identifiers. Fail the CI build automatically when:
- Grounded faithfulness drops more than `1.5%` below the baseline release.
- Retrieval `Recall@5` falls below `90%`.
- `p95` end-to-end latency exceeds the service SLO budget.
