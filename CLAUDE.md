# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- **Run all tests:** `npm test` (uses Node.js built-in test runner: `node --test test/test.mjs`)
- **Run a single test by name:** `node --test --test-name-pattern="pattern" test/test.mjs`
- **Watch tests:** `npm run test:watch`
- **Lint:** `npm run lint` (ESLint on `src/`)
- **Demo server:** `npm run demo` (serves `index.html` via `npx serve .`)

No build step — the source is shipped directly as ES modules.

## Architecture

Single-file library (`src/MarkdownTextSplitter.js`) with zero dependencies. ESM-only (`"type": "module"`). Designed to run in browsers and Node.js 18+.

### Processing Pipeline

```
Input (URL/String/File) → ReadableStream → streamToLines() → Strategy.process() → Chunks
```

All input methods funnel through `_run(lineIterator)` in `MarkdownTextSplitter`, which delegates to the active strategy's `async *process()` generator.

### Strategy System

Five built-in strategies registered in `STRATEGY_REGISTRY` (a `Map`):

| Strategy | Class | Splits by |
|----------|-------|-----------|
| `semantic` | `SemanticStrategy` | Markdown structure via `SemanticParser` → `_groupBlocks` → `_assembleChunks` |
| `delimiter` | `DelimiterStrategy` | Custom delimiter string |
| `char` | `CharLimitStrategy` | Character count |
| `word` | `WordLimitStrategy` | Word count |
| `token` | `TokenLimitStrategy` | Estimated token count (extends `CharLimitStrategy` with token→char conversion) |

Custom strategies are registered via `MarkdownTextSplitter.registerStrategy(name, class)`. Each strategy class must implement `constructor(config)` and `async *process(lineIterator)` yielding chunk objects.

### Key Inheritance

`TokenLimitStrategy` extends `CharLimitStrategy` — it converts token limits to char limits in the constructor and reuses the parent's `_makeChunk`. The `this.name` property distinguishes them.

### Semantic Strategy Pipeline

`SemanticStrategy.process()` chains three stages:
1. **SemanticParser.parse()** — classifies lines into typed blocks (13 `BlockType` values). Tracks heading hierarchy, code fence state, and frontmatter.
2. **_groupBlocks()** — merges related blocks (code + surrounding text, videos, links) while respecting atomic block rules (`ATOMIC_BLOCKS` set: code_block, table, video_embed, frontmatter).
3. **_assembleChunks()** — merges groups into token-budgeted chunks with configurable overlap.

### Chunk Object

All strategies produce chunks with the same shape: `id`, `index`, `content`, `tokenEstimate`, `lines`, `heading`, `headingPath`, `hasCode`, `hasTable`, `hasVideo`, `languages`, `links`, `videos`, `strategy`, `metadata`, etc. The `_run` method in `MarkdownTextSplitter` adds `metadata.splitterVersion` and `metadata.strategy` to every chunk.

## Testing

Tests are in `test/test.mjs` using Node.js built-in `node:test` and `node:assert`. Tests cover all five strategies, custom strategy registration, the semantic parser, edge cases (empty input, huge code blocks, frontmatter), and chunk metadata correctness. The test environment requires `TextDecoderStream` (Node.js 18+).
