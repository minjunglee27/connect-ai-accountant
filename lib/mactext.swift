// connect-ai-accountant: text from a PDF (PDFKit) or a photo of a receipt (Vision OCR, Korean + English), on macOS only.
// Usage: swift mactext.swift <file>   -> plain text on stdout. Runs on this Mac; nothing is sent anywhere.
import Foundation
import PDFKit
import Vision
import AppKit

let args = CommandLine.arguments
guard args.count > 1 else { FileHandle.standardError.write("usage: mactext <file>\n".data(using: .utf8)!); exit(2) }
let url = URL(fileURLWithPath: args[1])
let ext = url.pathExtension.lowercased()

func ocr(_ cg: CGImage) -> String {
  let req = VNRecognizeTextRequest()
  req.recognitionLevel = .accurate
  req.usesLanguageCorrection = true
  if #available(macOS 13.0, *) { req.recognitionLanguages = ["ko-KR", "en-US"] }
  let handler = VNImageRequestHandler(cgImage: cg, options: [:])
  try? handler.perform([req])
  let lines = (req.results ?? []).compactMap { $0.topCandidates(1).first?.string }
  return lines.joined(separator: "\n")
}

if ext == "pdf" {
  guard let doc = PDFDocument(url: url) else { exit(1) }
  var out = doc.string ?? ""
  if out.trimmingCharacters(in: .whitespacesAndNewlines).count < 20 {
    // scanned PDF: render each page and read it
    out = ""
    for i in 0..<min(doc.pageCount, 10) {
      guard let page = doc.page(at: i) else { continue }
      let box = page.bounds(for: .mediaBox)
      let scale: CGFloat = 2.5
      let img = NSImage(size: NSSize(width: box.width * scale, height: box.height * scale))
      img.lockFocus()
      NSColor.white.set(); NSRect(origin: .zero, size: img.size).fill()
      if let ctx = NSGraphicsContext.current?.cgContext { ctx.scaleBy(x: scale, y: scale); page.draw(with: .mediaBox, to: ctx) }
      img.unlockFocus()
      if let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) { out += ocr(cg) + "\n" }
    }
  }
  print(out)
} else {
  guard let img = NSImage(contentsOf: url), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { exit(1) }
  print(ocr(cg))
}
