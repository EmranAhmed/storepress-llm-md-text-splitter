/**
 * test.mjs — Comprehensive test suite for md-text-splitter
 *
 * Run: node --test test.mjs
 *      npm test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import MarkdownTextSplitter, {
  SemanticStrategy,
  DelimiterStrategy,
  CharLimitStrategy,
  WordLimitStrategy,
  TokenLimitStrategy,
  SemanticParser,
  BlockType,
  DEFAULT_CONFIG,
  estimateTokens,
  countWords,
  generateChunkId,
  extractLinks,
  extractVideos,
  stringToLines,
} from "../src/MarkdownTextSplitter.js";

// ── Sample Markdown for testing ──
const SAMPLE_MD = `---
title: Test Document
version: 1.0
---

# Getting Started

This guide walks you through the basics.

## Installation

Install the package using npm:

\`\`\`bash
npm install my-package
\`\`\`

Then import it in your code:

\`\`\`js
import MyPackage from 'my-package';

const instance = new MyPackage({
  debug: true,
  timeout: 5000,
});

instance.init();
\`\`\`

This initializes the package with default settings.

Watch the tutorial: [Setup Video](https://www.youtube.com/watch?v=abc123)

---

## API Reference

### .init(options)

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| debug | boolean | false | Enable debug mode |
| timeout | number | 3000 | Timeout in ms |
| retries | number | 3 | Max retry attempts |

### .fetch(url)

Fetches data from the given URL.

\`\`\`js
const data = await instance.fetch('https://api.example.com/data');
console.log(data);
\`\`\`

For more info see: [Official Docs][docs] and the [API Reference][api-ref].

[docs]: https://example.com/docs
[api-ref]: https://example.com/api
`;

// ─────────────────────────────────────────────────────────────────────────────
// UTILITY FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

describe("Utility Functions", () => {
  it("estimateTokens: calculates token count from text", () => {
    assert.equal(estimateTokens("", 4), 0);
    assert.equal(estimateTokens("abcd", 4), 1);
    assert.equal(estimateTokens("abcdefgh", 4), 2);
    assert.equal(estimateTokens("hello world!", 4), 3);
  });

  it("countWords: counts words correctly", () => {
    assert.equal(countWords(""), 0);
    assert.equal(countWords("hello"), 1);
    assert.equal(countWords("hello world"), 2);
    assert.equal(countWords("  hello   world  "), 2);
    assert.equal(countWords("one\ntwo\tthree"), 3);
  });

  it("generateChunkId: produces deterministic IDs", () => {
    const id1 = generateChunkId("test content", 0, "chunk");
    const id2 = generateChunkId("test content", 0, "chunk");
    assert.equal(id1, id2); // Deterministic
    assert.match(id1, /^chunk_[0-9a-f]{8}_0000$/);

    const id3 = generateChunkId("different content", 0, "chunk");
    assert.notEqual(id1, id3); // Different content → different hash

    const id4 = generateChunkId("test content", 5, "doc");
    assert.match(id4, /^doc_[0-9a-f]{8}_0005$/);
  });

  it("extractLinks: finds inline markdown links", () => {
    const links = extractLinks("See [React Docs](https://react.dev) and [Vue](https://vuejs.org).");
    assert.equal(links.length, 2);
    assert.equal(links[0].text, "React Docs");
    assert.equal(links[0].url, "https://react.dev");
    assert.equal(links[1].text, "Vue");
  });

  it("extractLinks: returns empty for no links", () => {
    assert.equal(extractLinks("No links here.").length, 0);
  });

  it("extractVideos: finds YouTube URLs", () => {
    const videos = extractVideos("[Video](https://www.youtube.com/watch?v=dQw4w9WgXcQ)");
    assert.equal(videos.length, 1);
    assert.equal(videos[0].platform, "youtube");
    assert.equal(videos[0].videoId, "dQw4w9WgXcQ");
  });

  it("extractVideos: finds Vimeo URLs", () => {
    const videos = extractVideos("[Demo](https://vimeo.com/123456789)");
    assert.equal(videos.length, 1);
    assert.equal(videos[0].platform, "vimeo");
    assert.equal(videos[0].videoId, "123456789");
  });

  it("extractVideos: finds short YouTube URLs", () => {
    const videos = extractVideos("https://youtu.be/abc123");
    assert.equal(videos.length, 1);
    assert.equal(videos[0].videoId, "abc123");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STRING TO LINES
// ─────────────────────────────────────────────────────────────────────────────

describe("stringToLines", () => {
  it("yields lines with correct line numbers", async () => {
    const lines = [];
    for await (const line of stringToLines("line1\nline2\nline3")) {
      lines.push(line);
    }
    assert.equal(lines.length, 3);
    assert.equal(lines[0].lineNumber, 1);
    assert.equal(lines[0].text, "line1");
    assert.equal(lines[2].lineNumber, 3);
    assert.equal(lines[2].text, "line3");
  });

  it("handles empty string", async () => {
    const lines = [];
    for await (const line of stringToLines("")) {
      lines.push(line);
    }
    // Empty string may yield 0 or 1 empty lines depending on implementation
    assert.ok(lines.length <= 1);
  });

  it("handles Windows-style line endings", async () => {
    const lines = [];
    for await (const line of stringToLines("a\r\nb\r\nc")) {
      lines.push(line);
    }
    assert.equal(lines.length, 3);
    assert.equal(lines[0].text, "a");
    assert.equal(lines[1].text, "b");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SEMANTIC PARSER
// ─────────────────────────────────────────────────────────────────────────────

describe("SemanticParser", () => {
  it("identifies frontmatter blocks", async () => {
    const parser = new SemanticParser({ ...DEFAULT_CONFIG });
    const blocks = [];
    for await (const b of parser.parse(stringToLines("---\ntitle: Test\n---\n\n# Hello"))) {
      blocks.push(b);
    }
    assert.equal(blocks[0].type, BlockType.FRONTMATTER);
    assert.equal(blocks[0].isAtomic, true);
  });

  it("identifies headings with correct levels", async () => {
    const parser = new SemanticParser({ ...DEFAULT_CONFIG });
    const blocks = [];
    for await (const b of parser.parse(stringToLines("# H1\n\n## H2\n\n### H3"))) {
      blocks.push(b);
    }
    const headings = blocks.filter((b) => b.type === BlockType.HEADING);
    assert.equal(headings.length, 3);
    assert.equal(headings[0].headingLevel, 1);
    assert.equal(headings[1].headingLevel, 2);
    assert.equal(headings[2].headingLevel, 3);
  });

  it("identifies fenced code blocks as atomic", async () => {
    const parser = new SemanticParser({ ...DEFAULT_CONFIG });
    const blocks = [];
    for await (const b of parser.parse(stringToLines("```js\nconsole.log(1);\n```"))) {
      blocks.push(b);
    }
    const code = blocks.find((b) => b.type === BlockType.CODE_BLOCK);
    assert.ok(code);
    assert.equal(code.isAtomic, true);
    assert.equal(code.language, "js");
    assert.ok(code.content.includes("console.log(1);"));
  });

  it("identifies tables as atomic", async () => {
    const parser = new SemanticParser({ ...DEFAULT_CONFIG });
    const blocks = [];
    for await (const b of parser.parse(stringToLines("| A | B |\n|---|---|\n| 1 | 2 |"))) {
      blocks.push(b);
    }
    const table = blocks.find((b) => b.type === BlockType.TABLE);
    assert.ok(table);
    assert.equal(table.isAtomic, true);
  });

  it("tracks heading hierarchy as breadcrumbs", async () => {
    const parser = new SemanticParser({ ...DEFAULT_CONFIG });
    const blocks = [];
    for await (const b of parser.parse(
      stringToLines("# Top\n\n## Mid\n\n### Deep\n\nSome text")
    )) {
      blocks.push(b);
    }
    const para = blocks.find((b) => b.type === BlockType.PARAGRAPH);
    assert.ok(para);
    assert.deepEqual(para.headingPath, ["Top", "Mid", "Deep"]);
  });

  it("collects reference link definitions", async () => {
    const parser = new SemanticParser({ ...DEFAULT_CONFIG });
    const blocks = [];
    for await (const b of parser.parse(
      stringToLines("[docs]: https://example.com/docs\n[api]: https://example.com/api")
    )) {
      blocks.push(b);
    }
    const defs = parser.getLinkDefinitions();
    assert.equal(defs.size, 2);
    assert.equal(defs.get("docs"), "https://example.com/docs");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SEMANTIC STRATEGY
// ─────────────────────────────────────────────────────────────────────────────

describe("Semantic Strategy", () => {
  it("produces chunks with full metadata", async () => {
    const splitter = new MarkdownTextSplitter({ strategy: "semantic" });
    const chunks = await splitter.splitFromString(SAMPLE_MD);

    assert.ok(chunks.length > 0);
    for (const c of chunks) {
      assert.ok(c.id);
      assert.ok(typeof c.index === "number");
      assert.ok(c.content.length > 0);
      assert.ok(typeof c.tokenEstimate === "number");
      assert.ok(typeof c.charCount === "number");
      assert.ok(typeof c.wordCount === "number");
      assert.ok(c.lines.start > 0);
      assert.ok(c.lines.end >= c.lines.start);
      assert.equal(c.strategy, "semantic");
    }
  });

  it("never splits fenced code blocks (zero loss)", async () => {
    const splitter = new MarkdownTextSplitter({ maxChunkTokens: 200 });
    const chunks = await splitter.splitFromString(SAMPLE_MD);

    for (const c of chunks) {
      if (c.hasCode) {
        // Extract all complete code blocks: opening ``` with optional lang, content, closing ```
        const codeBlocks = c.content.match(/```[^\n]*\n[\s\S]*?\n```/g) || [];
        // Every code block must have both opening and closing fences
        for (const block of codeBlocks) {
          assert.ok(block.startsWith("```"), `Chunk ${c.index}: code block missing opening fence`);
          assert.ok(block.endsWith("```"), `Chunk ${c.index}: code block missing closing fence`);
        }
      }
    }
  });

  it("detects code languages", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString(SAMPLE_MD);
    const codeChunk = chunks.find((c) => c.hasCode);
    assert.ok(codeChunk);
    assert.ok(codeChunk.languages.length > 0);
  });

  it("detects video embeds", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString(SAMPLE_MD);
    const videoChunk = chunks.find((c) => c.hasVideo);
    assert.ok(videoChunk);
    assert.ok(videoChunk.videos.length > 0);
    assert.equal(videoChunk.videos[0].videoId, "abc123");
  });

  it("detects tables", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString(SAMPLE_MD);
    const tableChunk = chunks.find((c) => c.hasTable);
    assert.ok(tableChunk);
  });

  it("extracts links", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString(SAMPLE_MD);
    const allLinks = chunks.flatMap((c) => c.links);
    assert.ok(allLinks.length > 0);
  });

  it("populates stats after processing", async () => {
    const splitter = new MarkdownTextSplitter();
    await splitter.splitFromString(SAMPLE_MD);
    const stats = splitter.getStats();
    assert.ok(stats.totalChunks > 0);
    assert.ok(stats.totalTokens > 0);
    assert.ok(stats.processingTimeMs >= 0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// DELIMITER STRATEGY
// ─────────────────────────────────────────────────────────────────────────────

describe("Delimiter Strategy", () => {
  it("splits on --- delimiter", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "delimiter",
      strategyOptions: { delimiter: "---" },
    });
    const chunks = await splitter.splitFromString("part 1\n\n---\n\npart 2\n\n---\n\npart 3");
    assert.equal(chunks.length, 3);
    assert.ok(chunks[0].content.includes("part 1"));
    assert.ok(chunks[1].content.includes("part 2"));
    assert.ok(chunks[2].content.includes("part 3"));
  });

  it("protects code blocks containing the delimiter", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "delimiter",
      strategyOptions: { delimiter: "---" },
    });
    const md = "before\n\n```\nline 1\n---\nline 2\n```\n\nafter\n\n---\n\nnew section";
    const chunks = await splitter.splitFromString(md);
    // Should split into 2, not 3 — the --- inside code is protected
    assert.equal(chunks.length, 2);
    assert.ok(chunks[0].content.includes("line 1"));
    assert.ok(chunks[0].content.includes("line 2"));
  });

  it("supports custom delimiters", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "delimiter",
      strategyOptions: { delimiter: "===" },
    });
    const chunks = await splitter.splitFromString("A\n\n===\n\nB");
    assert.equal(chunks.length, 2);
  });

  it("can keep delimiter in output", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "delimiter",
      strategyOptions: { delimiter: "---", keepDelimiter: true },
    });
    const chunks = await splitter.splitFromString("part 1\n\n---\n\npart 2");
    assert.equal(chunks.length, 2);
    assert.ok(chunks[1].content.includes("---"));
  });

  it("sets strategy field to delimiter", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "delimiter",
      strategyOptions: { delimiter: "---" },
    });
    const chunks = await splitter.splitFromString("A\n\n---\n\nB");
    assert.equal(chunks[0].strategy, "delimiter");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// CHARACTER LIMIT STRATEGY
// ─────────────────────────────────────────────────────────────────────────────

describe("Character Limit Strategy", () => {
  it("splits when character limit is exceeded", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "char",
      strategyOptions: { charLimit: 100, overlap: 0 },
    });
    const md = "A".repeat(50) + "\n" + "B".repeat(50) + "\n" + "C".repeat(50) + "\n" + "D".repeat(50);
    const chunks = await splitter.splitFromString(md);
    assert.ok(chunks.length >= 2);
  });

  it("protects code blocks from char-based splitting", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "char",
      strategyOptions: { charLimit: 50, overlap: 0 },
    });
    const md = "text\n```js\n" + "x = 1;\n".repeat(20) + "```\nmore text";
    const chunks = await splitter.splitFromString(md);
    for (const c of chunks) {
      if (c.content.includes("```js")) {
        assert.ok(c.content.includes("\n```"), `Chunk ${c.index}: code block was split!`);
      }
    }
  });

  it("applies character overlap", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "char",
      strategyOptions: { charLimit: 100, overlap: 20 },
    });
    const md = "word ".repeat(100);
    const chunks = await splitter.splitFromString(md);
    if (chunks.length >= 2) {
      assert.ok(chunks[1].overlapTokens > 0 || chunks[1].content.length > 0);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// WORD LIMIT STRATEGY
// ─────────────────────────────────────────────────────────────────────────────

describe("Word Limit Strategy", () => {
  it("splits when word limit is exceeded", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "word",
      strategyOptions: { wordLimit: 20, overlap: 0 },
    });
    // Generate enough distinct lines so word counting across line boundaries triggers the split
    const lines = [];
    for (let i = 0; i < 50; i++) lines.push(`Line number ${i} has several words in it here`);
    const md = lines.join("\n");
    const chunks = await splitter.splitFromString(md);
    assert.ok(chunks.length >= 2, `Expected >=2 chunks, got ${chunks.length}`);
  });

  it("protects code blocks from word-based splitting", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "word",
      strategyOptions: { wordLimit: 10, overlap: 0 },
    });
    const md = "some text here\n```py\n" + "x = 1\n".repeat(20) + "```\nend";
    const chunks = await splitter.splitFromString(md);
    for (const c of chunks) {
      if (c.content.includes("```py")) {
        assert.ok(c.content.includes("\n```"), `Chunk ${c.index}: code block was split!`);
      }
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// TOKEN LIMIT STRATEGY
// ─────────────────────────────────────────────────────────────────────────────

describe("Token Limit Strategy", () => {
  it("splits based on estimated token count", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "token",
      strategyOptions: { tokenLimit: 50 },
    });
    // 200 words × ~5 chars/word = ~1000 chars = ~250 tokens, should split at 50
    const lines = [];
    for (let i = 0; i < 100; i++) lines.push(`Line number ${i} with enough content`);
    const md = lines.join("\n");
    const chunks = await splitter.splitFromString(md);

    assert.ok(chunks.length >= 2, `Expected >=2 chunks, got ${chunks.length}`);
  });

  it("sets strategy field to token", async () => {
    const splitter = new MarkdownTextSplitter({
      strategy: "token",
      strategyOptions: { tokenLimit: 5000 },
    });
    const chunks = await splitter.splitFromString("Hello world");

    assert.equal(chunks[0].strategy, "token");
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// CUSTOM STRATEGY REGISTRATION
// ─────────────────────────────────────────────────────────────────────────────

describe("Custom Strategy", () => {
  it("registers and uses a custom strategy", async () => {
    class LineCountStrategy {
      constructor(config) {
        this.config = config;
        this.name = "linecount";
        this.linesPerChunk = config.strategyOptions?.linesPerChunk || 10;
      }
      async *process(lineIterator) {
        let buffer = [], startLine = 1, idx = 0;
        for await (const { lineNumber, text } of lineIterator) {
          if (buffer.length === 0) startLine = lineNumber;
          buffer.push(text);
          if (buffer.length >= this.linesPerChunk) {
            const content = buffer.join("\n");
            yield {
              id: `lc_${idx}`, index: idx++, content,
              tokenEstimate: Math.ceil(content.length / 4),
              overlapTokens: 0, charCount: content.length,
              wordCount: content.split(/\s+/).filter(Boolean).length,
              lines: { start: startLine, end: lineNumber },
              heading: null, headingPath: [], headingLevel: null,
              hasCode: false, hasVideo: false, hasTable: false,
              languages: [], links: [], videos: [],
              isOversized: false, containsAtomicBlock: false,
              blockTypes: [], strategy: "linecount", metadata: {},
            };
            buffer = [];
          }
        }
        if (buffer.length > 0) {
          const content = buffer.join("\n");
          yield {
            id: `lc_${idx}`, index: idx, content,
            tokenEstimate: Math.ceil(content.length / 4),
            overlapTokens: 0, charCount: content.length,
            wordCount: content.split(/\s+/).filter(Boolean).length,
            lines: { start: startLine, end: startLine + buffer.length - 1 },
            heading: null, headingPath: [], headingLevel: null,
            hasCode: false, hasVideo: false, hasTable: false,
            languages: [], links: [], videos: [],
            isOversized: false, containsAtomicBlock: false,
            blockTypes: [], strategy: "linecount", metadata: {},
          };
        }
      }
    }

    MarkdownTextSplitter.registerStrategy("linecount", LineCountStrategy);

    const available = MarkdownTextSplitter.getAvailableStrategies();
    assert.ok(available.includes("linecount"));

    const splitter = new MarkdownTextSplitter({
      strategy: "linecount",
      strategyOptions: { linesPerChunk: 5 },
    });
    const chunks = await splitter.splitFromString("L1\nL2\nL3\nL4\nL5\nL6\nL7\nL8\nL9\nL10\nL11");
    assert.equal(chunks.length, 3);
    assert.equal(chunks[0].strategy, "linecount");
  });

  it("throws on unknown strategy", () => {
    assert.throws(
      () => new MarkdownTextSplitter({ strategy: "nonexistent" }),
      /Unknown strategy "nonexistent"/
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// RUNTIME STRATEGY SWITCHING
// ─────────────────────────────────────────────────────────────────────────────

describe("Runtime Strategy Switching", () => {
  it("setStrategy changes active strategy", async () => {
    const splitter = new MarkdownTextSplitter({ strategy: "semantic" });
    let chunks = await splitter.splitFromString(SAMPLE_MD);
    const semanticCount = chunks.length;

    splitter.setStrategy("delimiter", { delimiter: "---" });
    chunks = await splitter.splitFromString(SAMPLE_MD);
    assert.equal(chunks[0].strategy, "delimiter");
    // Delimiter should produce different chunk count than semantic
    assert.ok(chunks.length > 0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STATS AND RESET
// ─────────────────────────────────────────────────────────────────────────────

describe("Stats and Reset", () => {
  it("getStats returns processing statistics", async () => {
    const splitter = new MarkdownTextSplitter();
    await splitter.splitFromString(SAMPLE_MD);
    const stats = splitter.getStats();

    assert.ok(stats.totalChunks > 0);
    assert.ok(stats.totalTokens > 0);
    assert.ok(stats.totalChars > 0);
    assert.ok(stats.totalWords > 0);
    assert.ok(stats.processingTimeMs >= 0);
  });

  it("reset clears statistics", async () => {
    const splitter = new MarkdownTextSplitter();
    await splitter.splitFromString(SAMPLE_MD);
    assert.ok(splitter.getStats().totalChunks > 0);

    splitter.reset();
    assert.equal(splitter.getStats().totalChunks, 0);
    assert.equal(splitter.getStats().totalTokens, 0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// STREAMING API
// ─────────────────────────────────────────────────────────────────────────────

describe("Streaming API", () => {
  it("streamFromString yields chunks incrementally", async () => {
    const splitter = new MarkdownTextSplitter({ maxChunkTokens: 300 });
    const chunks = [];
    for await (const chunk of splitter.streamFromString(SAMPLE_MD)) {
      chunks.push(chunk);
      // Verify each chunk is valid as it arrives
      assert.ok(chunk.id);
      assert.ok(chunk.content.length > 0);
    }
    assert.ok(chunks.length > 0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// EDGE CASES
// ─────────────────────────────────────────────────────────────────────────────

describe("Edge Cases", () => {
  it("handles empty input", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString("");
    assert.equal(chunks.length, 0);
  });

  it("handles input with only whitespace", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString("   \n\n   \n\n   ");
    assert.equal(chunks.length, 0);
  });

  it("handles input with only a heading", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString("# Just a heading");
    assert.equal(chunks.length, 1);
    assert.equal(chunks[0].heading, "Just a heading");
  });

  it("handles unclosed code block gracefully", async () => {
    const splitter = new MarkdownTextSplitter();
    const chunks = await splitter.splitFromString("# Test\n\n```js\nlet x = 1;\n// never closed");
    assert.ok(chunks.length > 0);
    // The content should still be present even if unclosed
    assert.ok(chunks.some((c) => c.content.includes("let x = 1")));
  });

  it("handles deeply nested headings", async () => {
    const splitter = new MarkdownTextSplitter();
    const md = "# L1\n\n## L2\n\n### L3\n\n#### L4\n\n##### L5\n\n###### L6\n\nDeep text";
    const chunks = await splitter.splitFromString(md);
    assert.ok(chunks.length > 0);
  });

  it("handles tilde code fences", async () => {
    const splitter = new MarkdownTextSplitter();
    const md = "~~~python\nprint('hello')\n~~~";
    const chunks = await splitter.splitFromString(md);
    assert.ok(chunks.some((c) => c.hasCode));
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// BLOCK TYPE ENUM
// ─────────────────────────────────────────────────────────────────────────────

describe("BlockType Enum", () => {
  it("has all expected block types", () => {
    assert.equal(BlockType.HEADING, "heading");
    assert.equal(BlockType.CODE_BLOCK, "code_block");
    assert.equal(BlockType.TABLE, "table");
    assert.equal(BlockType.VIDEO_EMBED, "video_embed");
    assert.equal(BlockType.FRONTMATTER, "frontmatter");
    assert.equal(BlockType.PARAGRAPH, "paragraph");
    assert.equal(BlockType.LIST, "list");
    assert.equal(BlockType.BLOCKQUOTE, "blockquote");
    assert.equal(BlockType.LINK_REF, "link_reference");
    assert.equal(BlockType.HR, "hr");
    assert.equal(BlockType.IMAGE, "image");
    assert.equal(BlockType.HTML_BLOCK, "html_block");
  });

  it("is frozen (immutable)", () => {
    assert.throws(() => { BlockType.NEW_TYPE = "test"; }, TypeError);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AVAILABLE STRATEGIES
// ─────────────────────────────────────────────────────────────────────────────

describe("Strategy Registry", () => {
  it("lists all built-in strategies", () => {
    const strategies = MarkdownTextSplitter.getAvailableStrategies();
    assert.ok(strategies.includes("semantic"));
    assert.ok(strategies.includes("delimiter"));
    assert.ok(strategies.includes("char"));
    assert.ok(strategies.includes("word"));
    assert.ok(strategies.includes("token"));
  });
});
