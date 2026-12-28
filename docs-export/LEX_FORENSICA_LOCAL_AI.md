# Lex Forensica Axioms & Local AI

All 10 evidentiary axioms (LF-01..LF-10), dual-channel JSON output rules, and local Ollama / llama.cpp build commands.

- **PDF Sheet**: `pdf/lex-forensica-guide.pdf`
- **Default Base URL**: `http://127.0.0.1:3000`
- **Sanitized Notice**: No secrets or credentials included; replace `$ACCESS_TOKEN`, `$REFRESH_TOKEN`, `$TOKEN_ID`, or `$DISCORD_WEBHOOK_URL` with local runtime values.

## Key Hints & Safeguards

- LF-01 Provenance & LF-02 Non-Fabrication: cite explicit source IDs or turn indices; emit UNRESOLVED_GAP rather than inventing missing facts.
- LF-03 Burden of Proof & LF-04 Separation: classify claims (OBSERVED_FACT, CORROBORATED_INFERENCE, HYPOTHESIS, UNRESOLVED_GAP) and cap Channel 1 at 60 words.
- LF-05 Falsification & LF-06 Scope Gate: record at least one competing hypothesis with falsification condition; park tangents in parking_buffer.
- LF-07 Terminology Firewall & LF-08 Auditability: disambiguate EN/CZ polysemous terms and log selected, suppressed, and gated tool calls.
- LF-09 Sovereign Authority & LF-10 Confidentiality: gate binding actions on explicit human approval and never echo raw tokens or webhook URLs.

## Commands

### Download Lex Forensica YAML spec

```bash
curl -s 'http://127.0.0.1:3000/api/integration/lex-forensica?format=yaml' -o lex_forensica.llm.yaml
```

*Contains LF-01..LF-10 axioms, decoding profile, dual-channel JSON schema, and EN/CZ firewall.*

### Download Ollama Modelfile

```bash
curl -s 'http://127.0.0.1:3000/api/integration/lex-forensica?format=modelfile' -o Modelfile.lex-forensica
```

*Swap FROM to a 1B-3B Q4_K_M model on low-RAM Termux devices.*

### Build local Ollama model

```bash
ollama create lex-forensica -f contracts/Modelfile.lex-forensica
```

*Bakes temperature 0.10, top_p 0.85, num_ctx 8192, and all 10 axioms into the local model.*

### Run local Ollama strictly on loopback

```bash
OLLAMA_HOST=127.0.0.1:11434 ollama run lex-forensica
```

*Zero outbound telemetry; answers in EN or CZ matching input.*

### Run quantized GGUF with llama.cpp

```bash
llama-cli -m model.Q4_K_M.gguf --temp 0.10 --top-p 0.85 --ctx-size 8192 --no-display-prompt
```

*Alternative offline runtime matching contracts/lex_forensica.llm.yaml parameters.*
