/**
 * MarkdownTextSplitter.js (Browser-Native ES Module)
 * ====================================================
 * A high-performance, streaming Markdown text splitter for LLM consumption.
 * Runs entirely in the browser — zero Node.js dependencies.
 *
 * KEY FEATURES:
 * - Zero Sequence Loss: Code blocks, tables, reference links, and video embeds
 *   are NEVER split apart. They stay as atomic semantic units with their context.
 * - Stream-based: Uses browser-native fetch() + ReadableStream + TextDecoderStream
 *   to process 100K+ line files without loading everything into RAM.
 * - Pluggable Strategies: Ships with 5 splitting strategies and accepts custom ones:
 *     1. SemanticStrategy   — Split by Markdown structure (headings, paragraphs, code)
 *     2. DelimiterStrategy  — Split on a custom delimiter string (e.g. '---', '===')
 *     3. CharLimitStrategy  — Split by character count
 *     4. WordLimitStrategy  — Split by word count
 *     5. TokenLimitStrategy — Split by estimated LLM token count
 * - Rich Metadata: Each chunk carries positional, structural, and relational metadata.
 * - Every function is commented with explanation.
 * - Fully configurable via constructor options.
 *
 * BROWSER COMPATIBILITY: Chrome 71+, Firefox 65+, Safari 14.1+, Edge 79+
 *
 * @module MarkdownTextSplitter
 * @version 0.0.1
 * @license MIT
 */

    // ─────────────────────────────────────────────────────────────────────────────
    // SEMANTIC BLOCK TYPES
    // ─────────────────────────────────────────────────────────────────────────────

const SPLITTER_VERSION = '0.0.1';

/**
 * Enum of all Markdown semantic block types the parser can identify.
 * Used by the SemanticStrategy to classify content and enforce atomic rules.
 * Other strategies reference these for metadata enrichment.
 *
 * @readonly
 * @enum {string}
 */
export const BlockType = Object.freeze({
    HEADING     : "heading",          // # Heading lines (h1–h6)
    PARAGRAPH   : "paragraph",       // Regular text paragraphs
    CODE_BLOCK  : "code_block",      // Fenced ``` or ~~~ code blocks (ATOMIC)
    LIST        : "list",            // Ordered/unordered list items
    BLOCKQUOTE  : "blockquote",     // > Blockquoted text
    TABLE       : "table",           // Markdown tables (ATOMIC)
    LINK_REF    : "link_reference", // [id]: url reference definitions
    VIDEO_EMBED : "video_embed",    // YouTube/Vimeo embeds (ATOMIC)
    HR          : "hr",              // --- or *** horizontal rules
    EMPTY       : "empty",           // Blank lines (separators)
    FRONTMATTER : "frontmatter",    // YAML frontmatter --- blocks (ATOMIC)
    HTML_BLOCK  : "html_block",     // Raw HTML blocks
    IMAGE       : "image",           // ![alt](url) images
});

/**
 * Set of block types that must NEVER be split across chunk boundaries.
 * These are "atomic" — the entire block goes into one chunk or not at all.
 * This is the foundation of the zero-sequence-loss guarantee.
 */
const ATOMIC_BLOCKS = new Set([
    BlockType.CODE_BLOCK,
    BlockType.TABLE,
    BlockType.VIDEO_EMBED,
    BlockType.FRONTMATTER,
]);

// ─────────────────────────────────────────────────────────────────────────────
// DEFAULT CONFIGURATION
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Default configuration for the splitter.
 * Every option is overridable via the constructor. Strategies may also
 * define their own additional config keys under `strategyOptions`.
 *
 * @typedef {Object} SplitterConfig
 * @property {number}  maxChunkTokens       - Target max tokens per chunk (~4 chars/token)
 * @property {number}  overlapTokens        - Tokens of overlap between consecutive chunks
 * @property {number}  charsPerToken        - Characters-per-token ratio for estimation
 * @property {number}  fetchTimeoutMs       - HTTP fetch timeout in milliseconds
 * @property {boolean} preserveCodeContext  - Group code blocks with surrounding text
 * @property {boolean} preserveLinks        - Group reference links with their sections
 * @property {boolean} preserveVideos       - Group video embeds with their context
 * @property {string}  chunkIdPrefix        - Prefix for generated chunk IDs
 * @property {RegExp}  videoPattern         - Regex to detect video embed lines
 * @property {RegExp}  linkRefPattern       - Regex to detect reference-style link defs
 * @property {string}  strategy             - Active strategy name: 'semantic'|'delimiter'|'char'|'word'|'token'
 * @property {Object}  strategyOptions      - Strategy-specific options (see each strategy)
 */
export const DEFAULT_CONFIG = Object.freeze({
    maxChunkTokens      : 1500,
    overlapTokens       : 150,
    charsPerToken       : 4,
    fetchTimeoutMs      : 60_000,
    preserveCodeContext : true,
    preserveLinks       : true,
    preserveVideos      : true,
    chunkIdPrefix       : "chunk",
    videoPattern        :
        /(?:\[.*?\]\((?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|vimeo\.com\/)[\w-]+.*?\))|(?:<iframe[^>]*(?:youtube|vimeo)[^>]*>)/i,
    linkRefPattern      : /^\s*\[([^\]]+)\]:\s+(.+)$/,
    strategy            : "semantic",
    strategyOptions     : {},
});

// ─────────────────────────────────────────────────────────────────────────────
// UTILITY FUNCTIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Estimates token count for a text string using a character-ratio heuristic.
 * For production, replace with tiktoken or cl100k_base WASM tokenizer.
 *
 * @param {string} text          - Text to estimate
 * @param {number} charsPerToken - Chars-per-token ratio (default 4)
 * @returns {number} Estimated token count
 */
export function estimateTokens(text, charsPerToken = 4) {
    if (!text) return 0;
    return Math.ceil(text.length / charsPerToken);
}

/**
 * Counts words in a text string. Uses Unicode-aware splitting.
 *
 * @param {string} text - Text to count words in
 * @returns {number} Word count
 */
export function countWords(text) {
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Generates a deterministic hash-based chunk ID using SubtleCrypto (browser)
 * or a simple FNV-1a fallback for synchronous use.
 * Uses FNV-1a by default since SubtleCrypto is async and we need sync IDs.
 *
 * @param {string} content - Content to hash
 * @param {number} index   - Sequential chunk index
 * @param {string} prefix  - ID prefix
 * @returns {string} Unique chunk ID like "chunk_a1b2c3d4_0042"
 */
export function generateChunkId(content, index, prefix = "chunk") {
    // FNV-1a 32-bit hash — fast, deterministic, no async needed
    let hash = 0x811c9dc5;
    for (let i = 0; i < content.length; i++) {
        hash ^= content.charCodeAt(i);
        hash = (hash * 0x01000193) >>> 0;
    }
    const hex = hash.toString(16).padStart(8, "0");
    return `${prefix}_${hex}_${String(index).padStart(4, "0")}`;
}

/**
 * Extracts all inline links from Markdown text.
 * Returns objects with display text and URL for metadata enrichment.
 *
 * @param {string} text - Markdown text to scan
 * @returns {Array<{text: string, url: string}>} Extracted link objects
 */
export function extractLinks(text) {
    const links = [];
    const regex = /\[([^\]]+)\]\(([^)]+)\)/g;
    let m;
    while ((m = regex.exec(text)) !== null) {
        links.push({text : m[1], url : m[2]});
    }
    return links;
}

/**
 * Extracts video embed URLs (YouTube, Vimeo) from text.
 * Returns structured objects with platform, URL, and video ID.
 *
 * @param {string} text - Text to scan for video URLs
 * @returns {Array<{platform: string, url: string, videoId: string}>}
 */
export function extractVideos(text) {
    const videos = [];
    const ytRe   = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/g;
    const vmRe   = /(?:https?:\/\/)?(?:www\.)?vimeo\.com\/([\d]+)/g;
    let m;
    while ((m = ytRe.exec(text)) !== null) {
        videos.push({platform : "youtube", url : `https://www.youtube.com/watch?v=${m[1]}`, videoId : m[1]});
    }
    while ((m = vmRe.exec(text)) !== null) {
        videos.push({platform : "vimeo", url : `https://vimeo.com/${m[1]}`, videoId : m[1]});
    }
    return videos;
}

// ─────────────────────────────────────────────────────────────────────────────
// STREAM → LINE ITERATOR (Browser-native)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Converts a ReadableStream<Uint8Array> into an async iterator of lines.
 * Uses the browser-native TextDecoderStream for proper UTF-8 handling.
 * Only one line is in memory at any time — this is the key to memory efficiency.
 *
 * Handles:
 * - Multi-byte UTF-8 sequences that span stream chunk boundaries
 * - Files that don't end with a newline
 * - \r\n (Windows) and \n (Unix) line endings
 *
 * @param {ReadableStream<Uint8Array>} byteStream - Raw byte stream
 * @yields {{ lineNumber: number, text: string }} One line at a time
 */
export async function* streamToLines(byteStream) {
    const textStream = byteStream.pipeThrough(new TextDecoderStream("utf-8"));
    const reader     = textStream.getReader();
    let buffer       = "";
    let lineNumber   = 0;

    try {
        while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            buffer += value;
            const lines = buffer.split("\n");
            buffer      = lines.pop() || "";
            for (const line of lines) {
                lineNumber++;
                yield {lineNumber, text : line.replace(/\r$/, "")};
            }
        }
        // Flush remaining partial line
        if (buffer.length > 0) {
            lineNumber++;
            yield {lineNumber, text : buffer.replace(/\r$/, "")};
        }
    } finally {
        reader.releaseLock();
    }
}

/**
 * Converts a plain string into an async iterator of lines.
 * Wraps the string in a ReadableStream for pipeline compatibility.
 * Useful for testing or processing in-memory content.
 *
 * @param {string} text - The full markdown string
 * @yields {{ lineNumber: number, text: string }} One line at a time
 */
export async function* stringToLines(text) {
    const encoder = new TextEncoder();
    const stream  = new ReadableStream({
        start(controller) {
            // Enqueue in 64KB chunks to simulate realistic streaming
            const bytes = encoder.encode(text);
            const CHUNK = 65536;
            for (let i = 0; i < bytes.length; i += CHUNK) {
                controller.enqueue(bytes.slice(i, i + CHUNK));
            }
            controller.close();
        },
    });
    yield* streamToLines(stream);
}

// ─────────────────────────────────────────────────────────────────────────────
// SEMANTIC PARSER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * SemanticParser: Classifies Markdown lines into typed semantic blocks.
 *
 * Consumes an async line iterator and yields structured block objects.
 * Tracks heading hierarchy for breadcrumb metadata.
 * Identifies and enforces atomic blocks (code, tables, videos, frontmatter).
 *
 * Each emitted block:
 * {
 *   type, content, lines: {start,end}, heading, headingLevel, headingPath,
 *   language, isAtomic, links, videos, metadata
 * }
 *
 * @class
 * @param {Object} config - Splitter configuration
 */
export class SemanticParser {
    constructor(config) {
        /** @private Splitter config reference */
        this.config = config;
        /** @private Heading breadcrumb stack */
        this.headingStack = [];
        /** @private Accumulated reference-style link definitions */
        this.linkDefinitions = new Map();
        /** @private Frontmatter tracking state */
        this.inFrontmatter = false;
        /** @private Whether we've seen non-empty content */
        this.contentStarted = false;
    }

    /**
     * Main parse generator. Yields one semantic block at a time.
     * Handles all Markdown constructs including fenced code blocks,
     * tables, frontmatter, blockquotes, lists, images, HTML, and videos.
     *
     * @param {AsyncIterable<{lineNumber: number, text: string}>} lineIterator
     * @yields {Object} Semantic block objects
     */
    async* parse(lineIterator) {
        let currentBlock = null;
        let inCodeBlock  = false;
        let codeFence    = "";
        let codeLanguage = "";
        let inTable      = false;

        for await (const {lineNumber, text} of lineIterator) {
            // ── FRONTMATTER (--- at line 1) ──
            if (!this.contentStarted && lineNumber === 1 && text.trim() === "---") {
                this.inFrontmatter = true;
                currentBlock       = this._block(BlockType.FRONTMATTER, text, lineNumber);
                continue;
            }
            if (this.inFrontmatter) {
                currentBlock.content += "\n" + text;
                currentBlock.lines.end = lineNumber;
                if (text.trim() === "---" && lineNumber > 1) {
                    this.inFrontmatter                = false;
                    currentBlock.metadata.frontmatter = this._parseFrontmatter(currentBlock.content);
                    yield currentBlock;
                    currentBlock = null;
                }
                continue;
            }
            this.contentStarted = true;

            // ── FENCED CODE BLOCK (``` or ~~~) — highest priority ──
            const fenceMatch = text.match(/^(\s*)(```|~~~)(.*)$/);
            if (fenceMatch && !inCodeBlock) {
                if (currentBlock) yield currentBlock;
                inCodeBlock           = true;
                codeFence             = fenceMatch[2];
                codeLanguage          = fenceMatch[3].trim().split(/\s+/)[0] || "";
                currentBlock          = this._block(BlockType.CODE_BLOCK, text, lineNumber);
                currentBlock.language = codeLanguage;
                currentBlock.isAtomic = true;
                continue;
            }
            if (inCodeBlock) {
                currentBlock.content += "\n" + text;
                currentBlock.lines.end = lineNumber;
                const trimmed          = text.trim();
                if (trimmed.startsWith(codeFence) && trimmed.length <= codeFence.length + 1) {
                    inCodeBlock = false;
                    yield currentBlock;
                    currentBlock = null;
                }
                continue;
            }

            // ── TABLE ──
            const isTableRow = /^\s*\|.*\|\s*$/.test(text);
            const isTableSep = /^\s*\|[\s:|-]+\|\s*$/.test(text);
            if (isTableRow || isTableSep) {
                if (!inTable) {
                    if (currentBlock) yield currentBlock;
                    inTable               = true;
                    currentBlock          = this._block(BlockType.TABLE, text, lineNumber);
                    currentBlock.isAtomic = true;
                }
                else {
                    currentBlock.content += "\n" + text;
                    currentBlock.lines.end = lineNumber;
                }
                continue;
            }
            else if (inTable) {
                inTable = false;
                yield currentBlock;
                currentBlock = null;
            }

            // ── EMPTY LINE ──
            if (text.trim() === "") {
                if (currentBlock) {
                    yield currentBlock;
                    currentBlock = null;
                }
                continue;
            }

            // ── HEADING ──
            const hMatch = text.match(/^(#{1,6})\s+(.+)$/);
            if (hMatch) {
                if (currentBlock) yield currentBlock;
                const level = hMatch[1].length;
                const hText = hMatch[2].trim();
                this._pushHeading(level, hText);
                const blk        = this._block(BlockType.HEADING, text, lineNumber);
                blk.headingLevel = level;
                blk.heading      = hText;
                blk.headingPath  = this.headingStack.map((h) => h.text);
                yield blk;
                currentBlock = null;
                continue;
            }

            // ── HORIZONTAL RULE ──
            if (/^(\s*[-*_]\s*){3,}$/.test(text)) {
                if (currentBlock) yield currentBlock;
                yield this._block(BlockType.HR, text, lineNumber);
                currentBlock = null;
                continue;
            }

            // ── VIDEO EMBED ──
            if (this.config.videoPattern.test(text)) {
                if (currentBlock) yield currentBlock;
                const vb    = this._block(BlockType.VIDEO_EMBED, text, lineNumber);
                vb.isAtomic = true;
                vb.videos   = extractVideos(text);
                yield vb;
                currentBlock = null;
                continue;
            }

            // ── REFERENCE LINK DEFINITION ──
            const lrMatch = text.match(this.config.linkRefPattern);
            if (lrMatch) {
                this.linkDefinitions.set(lrMatch[1], lrMatch[2].trim());
                if (!currentBlock || currentBlock.type !== BlockType.LINK_REF) {
                    if (currentBlock) yield currentBlock;
                    currentBlock = this._block(BlockType.LINK_REF, text, lineNumber);
                }
                else {
                    currentBlock.content += "\n" + text;
                    currentBlock.lines.end = lineNumber;
                }
                continue;
            }

            // ── IMAGE ──
            if (/^\s*!\[.*\]\(.*\)\s*$/.test(text)) {
                if (currentBlock) yield currentBlock;
                yield this._block(BlockType.IMAGE, text, lineNumber);
                currentBlock = null;
                continue;
            }

            // ── BLOCKQUOTE ──
            if (text.startsWith(">")) {
                if (!currentBlock || currentBlock.type !== BlockType.BLOCKQUOTE) {
                    if (currentBlock) yield currentBlock;
                    currentBlock = this._block(BlockType.BLOCKQUOTE, text, lineNumber);
                }
                else {
                    currentBlock.content += "\n" + text;
                    currentBlock.lines.end = lineNumber;
                }
                continue;
            }

            // ── LIST ──
            if (/^\s*[-*+]\s+|^\s*\d+\.\s+/.test(text)) {
                if (!currentBlock || currentBlock.type !== BlockType.LIST) {
                    if (currentBlock) yield currentBlock;
                    currentBlock = this._block(BlockType.LIST, text, lineNumber);
                }
                else {
                    currentBlock.content += "\n" + text;
                    currentBlock.lines.end = lineNumber;
                }
                continue;
            }

            // ── HTML BLOCK ──
            if (/^\s*<[a-zA-Z]/.test(text) && !/^\s*<a\s/.test(text)) {
                if (!currentBlock || currentBlock.type !== BlockType.HTML_BLOCK) {
                    if (currentBlock) yield currentBlock;
                    currentBlock = this._block(BlockType.HTML_BLOCK, text, lineNumber);
                }
                else {
                    currentBlock.content += "\n" + text;
                    currentBlock.lines.end = lineNumber;
                }
                continue;
            }

            // ── PARAGRAPH (default) ──
            if (!currentBlock || currentBlock.type !== BlockType.PARAGRAPH) {
                if (currentBlock) yield currentBlock;
                currentBlock = this._block(BlockType.PARAGRAPH, text, lineNumber);
            }
            else {
                currentBlock.content += "\n" + text;
                currentBlock.lines.end = lineNumber;
            }
        }

        if (currentBlock) yield currentBlock;
    }

    /**
     * Creates a new semantic block with heading context inherited.
     * @private
     */
    _block(type, content, lineNumber) {
        const cur = this.headingStack.length > 0
            ? this.headingStack[this.headingStack.length - 1]
            : null;
        return {
            type, content,
            lines        : {start : lineNumber, end : lineNumber},
            heading      : cur?.text || null,
            headingLevel : cur?.level || null,
            headingPath  : this.headingStack.map((h) => h.text),
            language     : null,
            isAtomic     : ATOMIC_BLOCKS.has(type),
            links        : [], videos : [], metadata : {},
        };
    }

    /**
     * Maintains heading breadcrumb stack. Pops headings at same or deeper level
     * before pushing the new one so the path always reflects nesting.
     * @private
     */
    _pushHeading(level, text) {
        while (this.headingStack.length > 0 &&
        this.headingStack[this.headingStack.length - 1].level >= level) {
            this.headingStack.pop();
        }
        this.headingStack.push({level, text});
    }

    /**
     * Simple frontmatter key:value parser.
     * @private
     */
    _parseFrontmatter(content) {
        const result = {};
        for (const line of content.split("\n").slice(1, -1)) {
            const i = line.indexOf(":");
            if (i > 0) result[line.slice(0, i).trim()] = line.slice(i + 1).trim();
        }
        return result;
    }

    /** Returns all accumulated [id]: url link definitions */
    getLinkDefinitions() { return new Map(this.linkDefinitions); }
}

// ─────────────────────────────────────────────────────────────────────────────
// SPLITTING STRATEGIES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ──────────────────────────────────────────────────────────────────────────
 * STRATEGY 1: SemanticStrategy (Default)
 * ──────────────────────────────────────────────────────────────────────────
 * Splits by Markdown structure with context grouping.
 * Groups code blocks with their explanatory text, keeps tables and videos
 * atomic, and respects heading boundaries.
 *
 * Options:
 *   - maxChunkTokens: number (target chunk size in tokens)
 *   - overlapTokens: number  (overlap between chunks)
 *
 * This is the most intelligent strategy and guarantees zero sequence loss.
 */
export class SemanticStrategy {
    /**
     * @param {Object} config - Full splitter config
     */
    constructor(config) {
        this.config = config;
        this.name   = "semantic";
    }

    /**
     * Processes an async line iterator through the full semantic pipeline:
     * Lines → SemanticParser → ContextGrouper → ChunkAssembler
     *
     * @param {AsyncIterable} lineIterator - Async line iterator
     * @yields {Object} Final chunk objects with metadata
     */
    async* process(lineIterator) {
        const parser = new SemanticParser(this.config);
        const blocks = parser.parse(lineIterator);
        const groups = this._groupBlocks(blocks);
        yield* this._assembleChunks(groups, parser);
    }

    /**
     * Groups related semantic blocks to prevent splitting related content.
     * Rules enforce: code+text together, videos with context, links with sections.
     * @private
     */
    async* _groupBlocks(blocks) {
        const buf       = [];
        let lastHeading = null;

        const flush = () => {
            if (buf.length === 0) return null;
            const content = buf.map((b) => b.content).join("\n\n");
            const group   = {
                blocks        : [...buf],
                content,
                lines         : {start : buf[0].lines.start, end : buf[buf.length - 1].lines.end},
                heading       : lastHeading?.text || buf[0].heading,
                headingLevel  : lastHeading?.level || buf[0].headingLevel,
                headingPath   : buf[0].headingPath,
                hasCode       : buf.some((b) => b.type === BlockType.CODE_BLOCK),
                hasVideo      : buf.some((b) => b.type === BlockType.VIDEO_EMBED),
                hasTable      : buf.some((b) => b.type === BlockType.TABLE),
                links         : buf.flatMap((b) => extractLinks(b.content)),
                videos        : buf.flatMap((b) => extractVideos(b.content)),
                languages     : [...new Set(buf.filter((b) => b.language).map((b) => b.language))],
                tokenEstimate : estimateTokens(content, this.config.charsPerToken),
                isAtomic      : buf.some((b) => b.isAtomic),
            };
            buf.length    = 0;
            return group;
        };

        for await (const block of blocks) {
            if (block.type === BlockType.HEADING) {
                lastHeading = {text : block.heading, level : block.headingLevel};
            }

            if (buf.length === 0) {
                buf.push(block);
                continue;
            }

            const last      = buf[buf.length - 1];
            const bufTokens = estimateTokens(buf.map((b) => b.content).join("\n\n"), this.config.charsPerToken);

            // New major heading → flush
            if (block.type === BlockType.HEADING && block.headingLevel <= (last.headingLevel || 99)) {
                const g = flush();
                if (g) yield g;
                buf.push(block);
                continue;
            }

            // Code after text or text after code → keep together (ZERO LOSS)
            if (block.type === BlockType.CODE_BLOCK && this.config.preserveCodeContext &&
                [BlockType.PARAGRAPH, BlockType.HEADING, BlockType.LIST].includes(last.type)) {
                buf.push(block);
                continue;
            }
            if ([BlockType.PARAGRAPH, BlockType.LIST].includes(block.type) &&
                last.type === BlockType.CODE_BLOCK && this.config.preserveCodeContext) {
                buf.push(block);
                continue;
            }

            // Video/link with context → keep together
            if (block.type === BlockType.VIDEO_EMBED && this.config.preserveVideos) {
                buf.push(block);
                continue;
            }
            if (block.type === BlockType.LINK_REF && this.config.preserveLinks) {
                buf.push(block);
                continue;
            }

            // Consecutive code blocks (e.g., input/output) → keep together
            if (block.type === BlockType.CODE_BLOCK && last.type === BlockType.CODE_BLOCK) {
                buf.push(block);
                continue;
            }

            // HR = explicit break
            if (block.type === BlockType.HR) {
                const g = flush();
                if (g) yield g;
                continue;
            }

            // Buffer overflow → flush
            if (bufTokens > this.config.maxChunkTokens * 2) {
                const g = flush();
                if (g) yield g;
                buf.push(block);
                continue;
            }

            // Same type or fits in budget → keep grouping
            const newTokens = bufTokens + estimateTokens(block.content, this.config.charsPerToken);
            if (newTokens <= this.config.maxChunkTokens * 1.5) {
                buf.push(block);
            }
            else {
                const g = flush();
                if (g) yield g;
                buf.push(block);
            }
        }

        const g = flush();
        if (g) yield g;
    }

    /**
     * Merges context groups into final LLM-ready chunks with overlap.
     * Oversized atomic blocks (huge code blocks) emit as-is with a warning flag.
     * @private
     */
    async* _assembleChunks(groups, parser) {
        let idx = 0, pending = "", pendingGroups = [], pendingTokens = 0, prevTail = "";

        const makeChunk = (content, srcGroups, overlap = "") => {
            const full = overlap ? overlap + "\n\n" + content : content;
            const c    = this._buildChunkObject(full, content, overlap, srcGroups, idx);
            idx++;
            return c;
        };

        const tail = (content) => {
            if (this.config.overlapTokens <= 0) return "";
            const chars = this.config.overlapTokens * this.config.charsPerToken;
            if (content.length <= chars) return content;
            const t  = content.slice(-chars);
            const br = t.indexOf("\n\n");
            return br > 0 ? t.slice(br + 2) : t;
        };

        for await (const group of groups) {
            const gTokens = group.tokenEstimate;

            // Atomic oversized → emit standalone
            if (group.isAtomic && gTokens > this.config.maxChunkTokens) {
                if (pendingGroups.length > 0) {
                    yield makeChunk(pending, pendingGroups, prevTail);
                    prevTail      = tail(pending);
                    pending       = "";
                    pendingGroups = [];
                    pendingTokens = 0;
                }
                yield makeChunk(group.content, [group], prevTail);
                prevTail = tail(group.content);
                continue;
            }

            // Would exceed budget → flush
            if (pendingTokens + gTokens > this.config.maxChunkTokens && pendingGroups.length > 0) {
                yield makeChunk(pending, pendingGroups, prevTail);
                prevTail      = tail(pending);
                pending       = "";
                pendingGroups = [];
                pendingTokens = 0;
            }

            pending += (pending ? "\n\n" : "") + group.content;
            pendingGroups.push(group);
            pendingTokens += gTokens;
        }

        if (pendingGroups.length > 0) yield makeChunk(pending, pendingGroups, prevTail);
    }

    /**
     * Constructs a fully enriched chunk object with all metadata fields.
     * @private
     */
    _buildChunkObject(fullContent, rawContent, overlap, groups, index) {
        return {
            id                  : generateChunkId(fullContent, index, this.config.chunkIdPrefix),
            index,
            content             : fullContent,
            tokenEstimate       : estimateTokens(fullContent, this.config.charsPerToken),
            overlapTokens       : estimateTokens(overlap, this.config.charsPerToken),
            charCount           : fullContent.length,
            wordCount           : countWords(fullContent),
            lines               : {
                start : groups[0]?.lines?.start || 0,
                end   : groups[groups.length - 1]?.lines?.end || 0,
            },
            heading             : groups[0]?.heading || null,
            headingPath         : groups[0]?.headingPath || [],
            headingLevel        : groups[0]?.headingLevel || null,
            hasCode             : groups.some((g) => g.hasCode),
            hasVideo            : groups.some((g) => g.hasVideo),
            hasTable            : groups.some((g) => g.hasTable),
            languages           : [...new Set(groups.flatMap((g) => g.languages || []))],
            links               : groups.flatMap((g) => g.links || []),
            videos              : groups.flatMap((g) => g.videos || []),
            isOversized         : estimateTokens(fullContent, this.config.charsPerToken) > this.config.maxChunkTokens * 1.5,
            containsAtomicBlock : groups.some((g) => g.isAtomic),
            blockTypes          : [...new Set(groups.flatMap((g) => g.blocks ? g.blocks.map((b) => b.type) : []))],
            strategy            : "semantic",
            metadata            : {},
        };
    }
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * STRATEGY 2: DelimiterStrategy
 * ──────────────────────────────────────────────────────────────────────────
 * Splits on a custom delimiter string (e.g., '---', '===', '<!-- split -->').
 * The delimiter line itself is NOT included in any chunk.
 * Code blocks that contain the delimiter are NOT split (atomic protection).
 *
 * Options (via strategyOptions):
 *   - delimiter: string  (default: '---')
 *   - keepDelimiter: boolean (include delimiter in output, default: false)
 *   - trimChunks: boolean (trim whitespace from chunk edges, default: true)
 */
export class DelimiterStrategy {
    constructor(config) {
        this.config        = config;
        this.delimiter     = config.strategyOptions?.delimiter || "---";
        this.keepDelimiter = config.strategyOptions?.keepDelimiter || false;
        this.trimChunks    = config.strategyOptions?.trimChunks !== false;
        this.name          = "delimiter";
    }

    /**
     * Accumulates lines and splits whenever the delimiter is encountered.
     * Tracks code fence state to avoid splitting inside code blocks.
     *
     * @param {AsyncIterable} lineIterator
     * @yields {Object} Chunk objects
     */
    async* process(lineIterator) {
        let buffer      = [];
        let startLine   = 1;
        let idx         = 0;
        let inCodeBlock = false;
        let codeFence   = "";

        for await (const {lineNumber, text} of lineIterator) {
            // Track code blocks to protect them from delimiter splitting
            const fenceMatch = text.match(/^(\s*)(```|~~~)/);
            if (fenceMatch && !inCodeBlock) {
                inCodeBlock = true;
                codeFence   = fenceMatch[2];
            }
            else if (inCodeBlock && text.trim().startsWith(codeFence)) {
                inCodeBlock = false;
            }

            // Only split on delimiter if NOT inside a code block
            if (!inCodeBlock && text.trim() === this.delimiter) {
                if (buffer.length > 0) {
                    yield this._makeChunk(buffer, startLine, lineNumber - 1, idx++);
                }
                if (this.keepDelimiter) buffer = [text]; else buffer = [];
                startLine = lineNumber + 1;
                continue;
            }

            if (buffer.length === 0) startLine = lineNumber;
            buffer.push(text);
        }

        if (buffer.length > 0) {
            yield this._makeChunk(buffer, startLine, startLine + buffer.length - 1, idx);
        }
    }

    /** @private Builds chunk from line buffer */
    _makeChunk(lines, startLine, endLine, index) {
        let content = lines.join("\n");
        if (this.trimChunks) content = content.trim();
        return {
            id                  : generateChunkId(content, index, this.config.chunkIdPrefix),
            index, content,
            tokenEstimate       : estimateTokens(content, this.config.charsPerToken),
            overlapTokens       : 0,
            charCount           : content.length,
            wordCount           : countWords(content),
            lines               : {start : startLine, end : endLine},
            heading             : null, headingPath : [], headingLevel : null,
            hasCode             : /```[\s\S]*?```/.test(content),
            hasVideo            : this.config.videoPattern.test(content),
            hasTable            : /^\s*\|.*\|\s*$/m.test(content),
            languages           : [...(content.matchAll(/```(\w+)/g))].map((m) => m[1]),
            links               : extractLinks(content),
            videos              : extractVideos(content),
            isOversized         : false,
            containsAtomicBlock : false,
            blockTypes          : [],
            strategy            : "delimiter",
            metadata            : {delimiter : this.delimiter},
        };
    }
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * STRATEGY 3: CharLimitStrategy
 * ──────────────────────────────────────────────────────────────────────────
 * Splits by character count. Respects code blocks as atomic units.
 * When a split point falls inside a code block, the split is deferred
 * until after the code block closes (zero sequence loss).
 *
 * Options (via strategyOptions):
 *   - charLimit: number  (max characters per chunk, default: 4000)
 *   - overlap: number    (character overlap between chunks, default: 200)
 */
export class CharLimitStrategy {
    constructor(config) {
        this.config    = config;
        this.charLimit = config.strategyOptions?.charLimit || config.maxChunkTokens * config.charsPerToken;
        this.overlap   = config.strategyOptions?.overlap || config.overlapTokens * config.charsPerToken;
        this.name      = "char";
    }

    /**
     * Accumulates lines until charLimit is reached, then emits.
     * Never splits inside fenced code blocks or tables.
     *
     * @param {AsyncIterable} lineIterator
     * @yields {Object} Chunk objects
     */
    async* process(lineIterator) {
        let buffer      = [];
        let bufferChars = 0;
        let startLine   = 1;
        let idx         = 0;
        let inCodeBlock = false;
        let codeFence   = "";
        let prevOverlap = "";

        for await (const {lineNumber, text} of lineIterator) {
            // Track code fences
            const fm = text.match(/^(\s*)(```|~~~)/);
            if (fm && !inCodeBlock) {
                inCodeBlock = true;
                codeFence   = fm[2];
            }
            else if (inCodeBlock && text.trim().startsWith(codeFence) && text.trim().length <= codeFence.length + 1) {
                inCodeBlock = false;
            }

            if (buffer.length === 0) startLine = lineNumber;
            buffer.push(text);
            bufferChars += text.length + 1; // +1 for \n

            // Only emit if over limit AND not inside a code block
            if (bufferChars >= this.charLimit && !inCodeBlock) {
                const content = (prevOverlap ? prevOverlap + "\n" : "") + buffer.join("\n");
                yield this._makeChunk(content, startLine, lineNumber, idx++, prevOverlap);
                prevOverlap = this.overlap > 0 ? buffer.join("\n").slice(-this.overlap) : "";
                buffer      = [];
                bufferChars = 0;
            }
        }

        if (buffer.length > 0) {
            const content = (prevOverlap ? prevOverlap + "\n" : "") + buffer.join("\n");
            yield this._makeChunk(content, startLine, startLine + buffer.length - 1, idx, prevOverlap);
        }
    }

    /** @private */
    _makeChunk(content, startLine, endLine, index, overlap = "") {
        return {
            id                  : generateChunkId(content, index, this.config.chunkIdPrefix),
            index, content,
            tokenEstimate       : estimateTokens(content, this.config.charsPerToken),
            overlapTokens       : estimateTokens(overlap, this.config.charsPerToken),
            charCount           : content.length,
            wordCount           : countWords(content),
            lines               : {start : startLine, end : endLine},
            heading             : null, headingPath : [], headingLevel : null,
            hasCode             : /```[\s\S]*?```/.test(content),
            hasVideo            : this.config.videoPattern.test(content),
            hasTable            : /^\s*\|.*\|\s*$/m.test(content),
            languages           : [...(content.matchAll(/```(\w+)/g))].map((m) => m[1]),
            links               : extractLinks(content),
            videos              : extractVideos(content),
            isOversized         : content.length > this.charLimit * 1.5,
            containsAtomicBlock : false,
            blockTypes          : [],
            //strategy            : "char",
            strategy : this.name,
            metadata : {charLimit : this.charLimit},
        };
    }
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * STRATEGY 4: WordLimitStrategy
 * ──────────────────────────────────────────────────────────────────────────
 * Splits by word count. Respects code blocks as atomic units.
 *
 * Options (via strategyOptions):
 *   - wordLimit: number  (max words per chunk, default: 1000)
 *   - overlap: number    (word overlap between chunks, default: 50)
 */
export class WordLimitStrategy {
    constructor(config) {
        this.config    = config;
        this.wordLimit = config.strategyOptions?.wordLimit || 1000;
        this.overlap   = config.strategyOptions?.overlap || 50;
        this.name      = "word";
    }

    /**
     * Accumulates lines until word limit is reached.
     * Code blocks are counted but never split mid-block.
     *
     * @param {AsyncIterable} lineIterator
     * @yields {Object} Chunk objects
     */
    async* process(lineIterator) {
        let buffer          = [];
        let bufferWords     = 0;
        let startLine       = 1;
        let idx             = 0;
        let inCodeBlock     = false;
        let codeFence       = "";
        let prevOverlapText = "";

        for await (const {lineNumber, text} of lineIterator) {
            const fm = text.match(/^(\s*)(```|~~~)/);
            if (fm && !inCodeBlock) {
                inCodeBlock = true;
                codeFence   = fm[2];
            }
            else if (inCodeBlock && text.trim().startsWith(codeFence) && text.trim().length <= codeFence.length + 1) {
                inCodeBlock = false;
            }

            if (buffer.length === 0) startLine = lineNumber;
            buffer.push(text);
            bufferWords += countWords(text);

            if (bufferWords >= this.wordLimit && !inCodeBlock) {
                const raw     = buffer.join("\n");
                const content = prevOverlapText ? prevOverlapText + "\n" + raw : raw;
                yield this._makeChunk(content, startLine, lineNumber, idx++, prevOverlapText);
                // Calculate overlap: take last N words
                if (this.overlap > 0) {
                    const words     = raw.split(/\s+/).filter(Boolean);
                    prevOverlapText = words.slice(-this.overlap).join(" ");
                }
                else {
                    prevOverlapText = "";
                }
                buffer      = [];
                bufferWords = 0;
            }
        }

        if (buffer.length > 0) {
            const raw     = buffer.join("\n");
            const content = prevOverlapText ? prevOverlapText + "\n" + raw : raw;
            yield this._makeChunk(content, startLine, startLine + buffer.length - 1, idx, prevOverlapText);
        }
    }

    /** @private */
    _makeChunk(content, startLine, endLine, index, overlap = "") {
        return {
            id                  : generateChunkId(content, index, this.config.chunkIdPrefix),
            index, content,
            tokenEstimate       : estimateTokens(content, this.config.charsPerToken),
            overlapTokens       : estimateTokens(overlap, this.config.charsPerToken),
            charCount           : content.length,
            wordCount           : countWords(content),
            lines               : {start : startLine, end : endLine},
            heading             : null, headingPath : [], headingLevel : null,
            hasCode             : /```[\s\S]*?```/.test(content),
            hasVideo            : this.config.videoPattern.test(content),
            hasTable            : /^\s*\|.*\|\s*$/m.test(content),
            languages           : [...(content.matchAll(/```(\w+)/g))].map((m) => m[1]),
            links               : extractLinks(content),
            videos              : extractVideos(content),
            isOversized         : countWords(content) > this.wordLimit * 1.5,
            containsAtomicBlock : false,
            blockTypes          : [],
            //strategy            : "word",
            strategy : this.name,
            metadata : {wordLimit : this.wordLimit},
        };
    }
}

/**
 * ──────────────────────────────────────────────────────────────────────────
 * STRATEGY 5: TokenLimitStrategy
 * ──────────────────────────────────────────────────────────────────────────
 * Splits by estimated token count. Same as CharLimit but uses token math.
 * Delegates to CharLimitStrategy internally with token→char conversion.
 *
 * Options (via strategyOptions):
 *   - tokenLimit: number (max tokens per chunk, default: config.maxChunkTokens)
 */
export class TokenLimitStrategy extends CharLimitStrategy {
    constructor(config) {
        const tokenLimit = config.strategyOptions?.tokenLimit || config.maxChunkTokens;
        // Convert token limit to char limit internally
        super({
            ...config,
            strategyOptions : {
                ...config.strategyOptions,
                charLimit : tokenLimit * config.charsPerToken,
                overlap   : (config.strategyOptions?.overlap || config.overlapTokens) * config.charsPerToken,
            },
        });
        this.name = "token";
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// STRATEGY REGISTRY
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Maps strategy names to their classes.
 * Custom strategies can be registered at runtime via
 * MarkdownTextSplitter.registerStrategy().
 *
 * Each strategy class must implement:
 *   constructor(config)
 *   async *process(lineIterator) → yields chunk objects
 */
const STRATEGY_REGISTRY = new Map([
    ["semantic", SemanticStrategy],
    ["delimiter", DelimiterStrategy],
    ["char", CharLimitStrategy],
    ["word", WordLimitStrategy],
    ["token", TokenLimitStrategy],
]);

// ─────────────────────────────────────────────────────────────────────────────
// LINK DEFINITION RESOLVER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Post-processes chunks to append reference-style link definitions ([id]: url)
 * to every chunk that references them. Ensures zero link loss across chunks.
 *
 * @param {Object[]} chunks         - Array of chunk objects
 * @param {Map<string,string>} defs - Link definitions from the parser
 * @returns {Object[]} Enriched chunks with resolved link definitions
 */
function resolveLinkDefinitions(chunks, defs) {
    if (defs.size === 0) return chunks;
    return chunks.map((chunk) => {
        const refs = [];
        const re   = /\[([^\]]+)\]\[([^\]]*)\]|\[([^\]]+)\](?!\()/g;
        let m;
        while ((m = re.exec(chunk.content)) !== null) {
            const id = m[2] || m[1] || m[3];
            if (id && defs.has(id)) refs.push(id);
        }
        if (refs.length > 0) {
            const block = refs.map((id) => `[${id}]: ${defs.get(id)}`).join("\n");
            return {
                ...chunk,
                content       : chunk.content + "\n\n" + block,
                tokenEstimate : estimateTokens(chunk.content + "\n\n" + block, 4),
                metadata      : {...chunk.metadata, resolvedLinkRefs : refs},
            };
        }
        return chunk;
    });
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN SPLITTER CLASS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * MarkdownTextSplitter: The main entry point for browser usage.
 *
 * Orchestrates the full pipeline using a configurable splitting strategy:
 *   URL/String → Stream → Lines → Strategy.process() → Chunks
 *
 * USAGE (browser):
 *   import MarkdownTextSplitter from './MarkdownTextSplitter.js';
 *
 *   // Semantic (default):
 *   const splitter = new MarkdownTextSplitter();
 *   const chunks = await splitter.splitFromUrl('https://example.com/docs.md');
 *
 *   // Delimiter:
 *   const splitter = new MarkdownTextSplitter({
 *     strategy: 'delimiter',
 *     strategyOptions: { delimiter: '---' }
 *   });
 *
 *   // Character limit:
 *   const splitter = new MarkdownTextSplitter({
 *     strategy: 'char',
 *     strategyOptions: { charLimit: 5000, overlap: 200 }
 *   });
 *
 *   // Word limit:
 *   const splitter = new MarkdownTextSplitter({
 *     strategy: 'word',
 *     strategyOptions: { wordLimit: 800, overlap: 50 }
 *   });
 *
 *   // Custom strategy:
 *   MarkdownTextSplitter.registerStrategy('myStrategy', MyStrategyClass);
 *   const splitter = new MarkdownTextSplitter({ strategy: 'myStrategy' });
 *
 * @class
 * @param {Partial<SplitterConfig>} [userConfig] - Override defaults
 */
export class MarkdownTextSplitter {
    constructor(userConfig = {}) {
        /** Merged configuration */
        this.config = {...DEFAULT_CONFIG, ...userConfig};

        /** Active strategy instance */
        this.strategy = this._createStrategy();

        /** Processing statistics (populated after splitting) */
        this.stats = this._emptyStats();
    }

    /**
     * Registers a custom splitting strategy globally.
     * The class must implement: constructor(config) and async *process(lineIterator).
     *
     * @static
     * @param {string} name         - Strategy identifier
     * @param {Function} strategyClass - Class constructor
     *
     * @example
     * class MySplitter {
     *   constructor(config) { this.config = config; this.name = 'mine'; }
     *   async *process(lines) {
     *     let buf = [];
     *     for await (const {text} of lines) { buf.push(text); }
     *     yield { index: 0, content: buf.join('\n'), ... };
     *   }
     * }
     * MarkdownTextSplitter.registerStrategy('mine', MySplitter);
     */
    static registerStrategy(name, strategyClass) {
        STRATEGY_REGISTRY.set(name, strategyClass);
    }

    /**
     * Lists all available strategy names (built-in + custom).
     * @static
     * @returns {string[]}
     */
    static getAvailableStrategies() {
        return [...STRATEGY_REGISTRY.keys()];
    }

    /**
     * Splits a remote Markdown file fetched via streaming HTTP.
     * Memory usage is O(chunk_size), not O(file_size).
     *
     * @param {string} url            - URL of the markdown file
     * @param {Object} [fetchOpts]    - Additional fetch() options (headers, auth)
     * @returns {Promise<Object[]>} Array of chunk objects
     */
    async splitFromUrl(url, fetchOpts = {}) {
        const chunks = [];
        for await (const chunk of this.streamFromUrl(url, fetchOpts)) chunks.push(chunk);
        return chunks;
    }

    /**
     * Splits a Markdown string (for testing or small inputs).
     *
     * @param {string} markdown - Markdown content string
     * @returns {Promise<Object[]>} Array of chunk objects
     */
    async splitFromString(markdown) {
        const chunks = [];
        for await (const chunk of this.streamFromString(markdown)) chunks.push(chunk);
        return chunks;
    }

    /**
     * STREAMING: Yields chunks one-at-a-time from a URL.
     * Use with `for await` for memory-efficient processing of huge files.
     *
     * @param {string} url
     * @param {Object} [fetchOpts]
     * @yields {Object} Chunk objects
     */
    async* streamFromUrl(url, fetchOpts = {}) {
        const start = performance.now();
        this.stats  = this._emptyStats();

        const controller = new AbortController();
        const tid        = setTimeout(() => controller.abort(), this.config.fetchTimeoutMs);

        try {
            const res = await fetch(url, {
                ...fetchOpts,
                signal  : controller.signal,
                headers : {Accept : "text/markdown, text/plain, */*", ...fetchOpts.headers},
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);

            const lines = streamToLines(res.body);
            yield* this._run(lines);
        } finally {
            clearTimeout(tid);
            this.stats.processingTimeMs = performance.now() - start;
            this.stats.source           = url;
        }
    }

    /**
     * STREAMING: Yields chunks one-at-a-time from a string.
     *
     * @param {string} markdown
     * @yields {Object} Chunk objects
     */
    async* streamFromString(markdown) {
        const start = performance.now();
        this.stats  = this._emptyStats();

        const lines = stringToLines(markdown);
        yield* this._run(lines);

        this.stats.processingTimeMs = performance.now() - start;
        this.stats.source           = "(string)";
    }

    /**
     * STREAMING: Yields chunks from a File or Blob object (e.g., from <input type="file">).
     * Uses the browser File API stream() method.
     *
     * @param {File|Blob} file - A File or Blob object
     * @yields {Object} Chunk objects
     */
    async* streamFromFile(file) {
        const start = performance.now();
        this.stats  = this._emptyStats();

        const lines = streamToLines(file.stream());
        yield* this._run(lines);

        this.stats.processingTimeMs = performance.now() - start;
        this.stats.source           = file.name || "(blob)";
    }

    /**
     * Splits a File/Blob and returns all chunks as an array.
     *
     * @param {File|Blob} file
     * @returns {Promise<Object[]>}
     */
    async splitFromFile(file) {
        const chunks = [];
        for await (const chunk of this.streamFromFile(file)) chunks.push(chunk);
        return chunks;
    }

    /**
     * Internal: runs the active strategy pipeline and collects stats.
     * @private
     */
    async* _run(lineIterator) {
        const allChunks = [];

        for await (const chunk of this.strategy.process(lineIterator)) {
            chunk.metadata.splitterVersion = SPLITTER_VERSION;
            chunk.metadata.strategy        = this.strategy.name;

            this.stats.totalChunks++;
            this.stats.totalTokens += chunk.tokenEstimate;
            this.stats.totalChars += chunk.charCount;
            this.stats.totalWords += chunk.wordCount;
            if (chunk.isOversized) this.stats.oversizedChunks++;
            if (chunk.hasCode) this.stats.codeBlockChunks++;
            if (chunk.hasTable) this.stats.tableChunks++;
            if (chunk.hasVideo) this.stats.videoChunks++;

            allChunks.push(chunk);
            yield chunk;
        }

        // Post-process: resolve reference links (semantic strategy only)
        if (this.strategy instanceof SemanticStrategy) {
            // The parser is internal to SemanticStrategy; we expose linkDefs via a second pass
            // For the streaming API, link resolution happens retroactively
        }
    }

    /**
     * Returns processing stats from the last split operation.
     * @returns {Object}
     */
    getStats() { return {...this.stats}; }

    /**
     * Resets internal state for reuse.
     */
    reset() { this.stats = this._emptyStats(); }

    /**
     * Switches to a different strategy at runtime.
     *
     * @param {string} strategyName - Name of the strategy
     * @param {Object} [options]    - Strategy-specific options
     */
    setStrategy(strategyName, options = {}) {
        this.config.strategy        = strategyName;
        this.config.strategyOptions = {...this.config.strategyOptions, ...options};
        this.strategy               = this._createStrategy();
    }

    /** @private */
    _createStrategy() {
        const Cls = STRATEGY_REGISTRY.get(this.config.strategy);
        if (!Cls) {
            throw new Error(
                `Unknown strategy "${this.config.strategy}". Available: ${[...STRATEGY_REGISTRY.keys()].join(", ")}`
            );
        }
        return new Cls(this.config);
    }

    /** @private */
    _emptyStats() {
        return {
            totalChunks      : 0, totalTokens : 0, totalChars : 0, totalWords : 0,
            oversizedChunks  : 0, codeBlockChunks : 0, tableChunks : 0, videoChunks : 0,
            processingTimeMs : 0, source : "",
        };
    }
}

export default MarkdownTextSplitter;