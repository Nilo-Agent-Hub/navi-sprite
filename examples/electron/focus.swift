// Optional development bridge. No prompt, keystrokes, values or window titles.
import ApplicationServices
import Foundation

func attribute(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
    var ref: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, name as CFString, &ref) == .success else { return nil }
    return ref
}

func focus(_ system: AXUIElement) -> String {
    guard let ref = attribute(system, kAXFocusedUIElementAttribute),
          CFGetTypeID(ref) == AXUIElementGetTypeID() else { return "null" }
    let element = ref as! AXUIElement
    AXUIElementSetMessagingTimeout(element, 0.15)
    guard let pos = attribute(element, kAXPositionAttribute),
          let size = attribute(element, kAXSizeAttribute),
          CFGetTypeID(pos) == AXValueGetTypeID(),
          CFGetTypeID(size) == AXValueGetTypeID() else { return "null" }
    var p = CGPoint.zero
    var s = CGSize.zero
    guard AXValueGetValue(pos as! AXValue, .cgPoint, &p),
          AXValueGetValue(size as! AXValue, .cgSize, &s),
          p.x.isFinite, p.y.isFinite, s.width.isFinite, s.height.isFinite else { return "null" }
    return #"{"x":\#(p.x),"y":\#(p.y),"width":\#(s.width),"height":\#(s.height)}"#
}

if CommandLine.arguments.contains("--check") {
    print(AXIsProcessTrusted() ? "available" : "permission required")
    exit(0)
}
guard AXIsProcessTrusted() else {
    fputs("macOS Accessibility permission required. Using in-app focus only.\n", stderr)
    exit(1)
}
let system = AXUIElementCreateSystemWide()
var previous = ""
while getppid() != 1 && AXIsProcessTrusted() {
    let next = autoreleasepool { focus(system) }
    if next != previous {
        print(next)
        fflush(stdout)
        previous = next
    }
    Thread.sleep(forTimeInterval: 0.2)
}
