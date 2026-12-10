import ApiError from '../../utils/ApiError.js'

function ensurePdfGlobals() {
  if (typeof globalThis.DOMMatrix === 'undefined') {
    globalThis.DOMMatrix = class DOMMatrixPolyfill {
      constructor(init) {
        if (Array.isArray(init) && init.length >= 6) {
          ;[this.a, this.b, this.c, this.d, this.e, this.f] = init
        } else {
          this.a = 1
          this.b = 0
          this.c = 0
          this.d = 1
          this.e = 0
          this.f = 0
        }
      }
      multiply(other = {}) {
        const a = this.a * (other.a ?? 1) + this.c * (other.b ?? 0)
        const b = this.b * (other.a ?? 1) + this.d * (other.b ?? 0)
        const c = this.a * (other.c ?? 0) + this.c * (other.d ?? 1)
        const d = this.b * (other.c ?? 0) + this.d * (other.d ?? 1)
        const e = this.a * (other.e ?? 0) + this.c * (other.f ?? 0) + this.e
        const f = this.b * (other.e ?? 0) + this.d * (other.f ?? 0) + this.f
        return new DOMMatrixPolyfill([a, b, c, d, e, f])
      }
      translate(tx = 0, ty = 0) {
        return this.multiply({ a: 1, b: 0, c: 0, d: 1, e: tx, f: ty })
      }
      scale(sx = 1, sy = sx) {
        return this.multiply({ a: sx, b: 0, c: 0, d: sy, e: 0, f: 0 })
      }
    }
  }
}

async function loadPdfParse() {
  ensurePdfGlobals()
  const { PDFParse } = await import('pdf-parse')
  return PDFParse
}

export const MAX_KNOWLEDGE_FILE_BYTES = 10 * 1024 * 1024
export const MAX_KNOWLEDGE_PDF_PAGES = 100
export const MAX_KNOWLEDGE_TEXT_CHARS = 300000

function cleanPageText(text) {
  return String(text || '')
    .normalize('NFC')
    .replace(/\u0000/g, '')
    .replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export async function extractDocumentPages({ buffer, mimetype, originalName }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ApiError(400, 'The uploaded civic document is empty.')
  }
  if (buffer.length > MAX_KNOWLEDGE_FILE_BYTES) {
    throw new ApiError(400, 'Civic documents must be 10 MB or smaller.')
  }

  if (mimetype === 'application/pdf') {
    if (buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
      throw new ApiError(400, 'The uploaded file is not a valid PDF document.')
    }

    const PDFParse = await loadPdfParse()
    const parser = new PDFParse({ data: buffer })
    try {
      const info = await parser.getInfo()
      if (info.total > MAX_KNOWLEDGE_PDF_PAGES) {
        throw new ApiError(400, `PDF documents may contain at most ${MAX_KNOWLEDGE_PDF_PAGES} pages.`)
      }
      const result = await parser.getText()
      if (result.pages.length > MAX_KNOWLEDGE_PDF_PAGES) {
        throw new ApiError(400, `PDF documents may contain at most ${MAX_KNOWLEDGE_PDF_PAGES} pages.`)
      }
      const pages = result.pages.map((page) => ({
        pageNumber: page.num,
        text: cleanPageText(page.text),
      }))
      const totalCharacters = pages.reduce((total, page) => total + page.text.length, 0)
      if (totalCharacters > MAX_KNOWLEDGE_TEXT_CHARS) {
        throw new ApiError(400, 'Extracted civic document text exceeds the 300,000 character limit.')
      }
      if (!pages.some((page) => page.text.length > 0)) {
        throw new ApiError(400, 'No selectable text was found in the PDF. Scanned-image PDFs are not supported.')
      }
      return pages
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(400, 'Unable to read this PDF. Ensure it is valid, unencrypted, and contains selectable text.')
    } finally {
      await parser.destroy()
    }
  }

  if (!['text/plain', 'text/markdown'].includes(mimetype)) {
    throw new ApiError(400, 'Only PDF, plain text, and Markdown documents are supported.')
  }
  if (!/\.(txt|md)$/i.test(originalName || '')) {
    throw new ApiError(400, 'Text documents must use a .txt or .md file extension.')
  }

  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    throw new ApiError(400, 'Text documents must use UTF-8 encoding.')
  }
  if (text.includes('\u0000')) {
    throw new ApiError(400, 'Binary content is not allowed in text documents.')
  }
  const cleanedText = cleanPageText(text)
  if (cleanedText.length === 0) {
    throw new ApiError(400, 'No readable text was found in the uploaded document.')
  }
  if (cleanedText.length > MAX_KNOWLEDGE_TEXT_CHARS) {
    throw new ApiError(400, 'Text documents may contain at most 300,000 characters.')
  }

  return [{ pageNumber: null, text: cleanedText }]
}

function splitLongParagraph(paragraph, maxChars, overlapChars) {
  const parts = []
  let start = 0

  while (start < paragraph.length) {
    let splitAt = Math.min(start + maxChars, paragraph.length)
    if (splitAt < paragraph.length) {
      const lastSpace = paragraph.lastIndexOf(' ', splitAt)
      if (lastSpace > start + maxChars * 0.55) splitAt = lastSpace
    }
    parts.push(paragraph.slice(start, splitAt).trim())
    if (splitAt >= paragraph.length) break

    let nextStart = Math.max(start + 1, splitAt - overlapChars)
    const nextWordBoundary = paragraph.indexOf(' ', nextStart)
    if (nextWordBoundary >= 0 && nextWordBoundary < splitAt) nextStart = nextWordBoundary + 1
    start = nextStart
  }
  return parts
}

function getOverlap(text, overlapChars) {
  if (!text || overlapChars <= 0) return ''
  const tail = text.slice(-overlapChars)
  const boundary = tail.indexOf(' ')
  return boundary >= 0 ? tail.slice(boundary + 1).trim() : tail.trim()
}

export function splitDocumentIntoChunks(pages, { maxChars = 1200, overlapChars = 160 } = {}) {
  if (!Array.isArray(pages) || maxChars < 200 || overlapChars < 0 || overlapChars >= maxChars) {
    throw new TypeError('Invalid civic document chunking parameters.')
  }

  const chunks = []
  for (const page of pages) {
    const cleaned = cleanPageText(page.text)
    if (!cleaned) continue

    let current = ''
    const flush = () => {
      if (!current) return
      chunks.push({ pageNumber: page.pageNumber ?? null, content: current })
      current = getOverlap(current, overlapChars)
    }

    const paragraphs = cleaned.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean)
    for (const paragraph of paragraphs) {
      for (const part of splitLongParagraph(paragraph, maxChars, overlapChars)) {
        const candidate = current ? `${current}\n\n${part}` : part
        if (candidate.length <= maxChars) {
          current = candidate
          continue
        }

        flush()
        const withOverlap = current ? `${current}\n${part}` : part
        if (withOverlap.length <= maxChars) {
          current = withOverlap
        } else {
          current = part
        }
      }
    }

    if (current) chunks.push({ pageNumber: page.pageNumber ?? null, content: current })
  }

  return chunks.map((chunk, chunkIndex) => ({ ...chunk, chunkIndex }))
}
