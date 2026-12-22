import AppKit

// Draws the app icon into an .iconset folder: swift make-icon.swift <folder>
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

func color(_ hex: Int) -> NSColor {
    NSColor(
        red: CGFloat(hex >> 16 & 0xFF) / 255, green: CGFloat(hex >> 8 & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255,
        alpha: 1)
}

func shape(_ points: [(CGFloat, CGFloat)]) -> NSBezierPath {
    let path = NSBezierPath()
    path.move(to: NSPoint(x: points[0].0, y: points[0].1))
    for (x, y) in points.dropFirst() { path.line(to: NSPoint(x: x, y: y)) }
    path.close()
    return path
}

func draw(_ pixels: Int) -> Data {
    let bitmap = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8, samplesPerPixel: 4,
        hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    let transform = NSAffineTransform()
    transform.scale(by: CGFloat(pixels) / 1024)
    transform.concat()

    let tile = NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 185, yRadius: 185)
    NSGradient(starting: color(0x565656), ending: color(0x2E2E2E))!.draw(in: tile, angle: -90)

    // A folded ribbon in the shape of an I. The stem is darker where it goes behind the two bands.
    let stem = shape([(430, 300), (594, 300), (594, 724), (430, 724)])
    NSGradient(colors: [color(0xA85400), color(0xE07A00), color(0xA85400)], atLocations: [0.1, 0.5, 0.9],
               colorSpace: .deviceRGB)!.draw(in: stem, angle: -90)
    let bands = [
        shape([(270, 580), (754, 690), (754, 830), (270, 720)]),
        shape([(270, 194), (754, 304), (754, 444), (270, 334)]),
    ]
    for band in bands { NSGradient(starting: color(0xFF8F00), ending: color(0xFFB340))!.draw(in: band, angle: 0) }
    NSGraphicsContext.current?.flushGraphics()
    return bitmap.representation(using: .png, properties: [:])!
}

for size in [16, 32, 128, 256, 512] {
    try draw(size).write(to: folder.appendingPathComponent("icon_\(size)x\(size).png"))
    try draw(size * 2).write(to: folder.appendingPathComponent("icon_\(size)x\(size)@2x.png"))
}
