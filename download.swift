import AppKit
let host = CommandLine.arguments[1]
let source = CommandLine.arguments[2]
guard host.range(of: "^[A-Za-z0-9_][A-Za-z0-9_.@-]*$", options:.regularExpression) != nil else {
    fputs("Invalid SSH alias: \(host)", stderr)
    exit(1)
}
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
app.activate(ignoringOtherApps:true)
let panel = NSSavePanel()
panel.directoryURL = FileManager.default.urls(for:.downloadsDirectory, in:.userDomainMask).first
panel.nameFieldStringValue = URL(fileURLWithPath:source).lastPathComponent
panel.canCreateDirectories = true
guard panel.runModal() == .OK, let target = panel.url else {exit(0)}
func download() throws {
    let temp = target.deletingLastPathComponent().appendingPathComponent(".explorer-" + UUID().uuidString)
    defer {try? FileManager.default.removeItem(at:temp)}
    let proc = Process()
    proc.executableURL = URL(fileURLWithPath:"/usr/bin/ssh")
    let quoted = "'" + source.replacingOccurrences(of:"'",with:"'\\''") + "'"
    proc.arguments = ["-o","BatchMode=yes",host,"cat -- " + quoted]
    try Data().write(to:temp)
    let output = try FileHandle(forWritingTo:temp)
    proc.standardOutput = output
    try proc.run()
    proc.waitUntilExit()
    try output.close()
    guard proc.terminationStatus == 0 else {throw CocoaError(.fileReadUnknown)}
    if rename(temp.path,target.path) != 0 {throw NSError(domain:NSPOSIXErrorDomain,code:Int(errno))}
    print(target.path)
}
do {try download()} catch {fputs(error.localizedDescription,stderr); exit(1)}
