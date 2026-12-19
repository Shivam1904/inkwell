import AppKit

// Draws the app icon into an .iconset folder: swift make-icon.swift <folder>
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

func draw(_ pixels: Int) -> Data {
    let bitmap = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4,
        hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    let transform = NSAffineTransform()
    transform.scale(by: CGFloat(pixels) / 1024)
    transform.concat()

    NSColor(red: 0.17, green: 0.20, blue: 0.23, alpha: 1).setFill()
    NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 185, yRadius: 185).fill()
    let lines: [(CGFloat, CGFloat)] = [(660, 420), (500, 300), (340, 380)]
    for (y, width) in lines {
        NSColor(red: 0.61, green: 0.67, blue: 0.72, alpha: 1).setFill()
        NSBezierPath(roundedRect: NSRect(x: 270, y: y, width: width, height: 56), xRadius: 28, yRadius: 28).fill()
        NSColor(red: 0.96, green: 0.70, blue: 0.36, alpha: 1).setFill()
        NSBezierPath(roundedRect: NSRect(x: 270 + width + 36, y: y - 36, width: 26, height: 128), xRadius: 13, yRadius: 13).fill()
    }
    NSGraphicsContext.current?.flushGraphics()
    return bitmap.representation(using: .png, properties: [:])!
}

for size in [16, 32, 128, 256, 512] {
    try draw(size).write(to: folder.appendingPathComponent("icon_\(size)x\(size).png"))
    try draw(size * 2).write(to: folder.appendingPathComponent("icon_\(size)x\(size)@2x.png"))
}
