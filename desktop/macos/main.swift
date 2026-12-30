import AVFoundation
import AppKit
import WebKit

let site = Bundle.main.resourceURL!.appendingPathComponent("site")
let sounds = site.appendingPathComponent("public/audio")
let node = Bundle.main.bundleURL.appendingPathComponent("Contents/MacOS/node")
let testing = CommandLine.arguments.contains("--self-test")
var port = 3176
var address: String { "http://127.0.0.1:\(port)" }
func trusted(_ url: URL?) -> Bool {
  guard let url else { return false }
  return url.scheme == "http" && url.host == "127.0.0.1" && url.port == port && url.user == nil
    && url.password == nil
}
func service(at directory: URL, port: Int) throws -> Process {
  try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
  let p = Process()
  p.currentDirectoryURL = directory
  p.executableURL = node
  p.arguments = [site.appendingPathComponent("server.mjs").path, "--local"]
  let home = NSHomeDirectory()
  p.environment = [
    "HOME": home, "PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:\(home)/.local/bin",
    "HOST": "127.0.0.1", "PORT": String(port), "TIDENEST_SPEECH_DISABLED": "1",
    "LOOK_FILE": directory.appendingPathComponent("data/looks.json").path,
  ]
  return p
}

// Test the packaged runtime without opening a window or reading a user's workspace.
func selfTest() throws {
  let tmp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  defer { try? FileManager.default.removeItem(at: tmp) }
  precondition(trusted(URL(string: address)) && !trusted(URL(string: "https://example.org")))
  precondition(Sounds.clip("azure/../x.mp3", under: sounds) == nil)
  for kind in Sounds.signals.keys {
    let player = try AVAudioPlayer(data: Sounds.chime(kind)!)
    precondition(player.duration > 0.05)
  }
  let player = try AVAudioPlayer(contentsOf: Sounds.clip("azure/aki-cheer.mp3", under: sounds)!)
  precondition(player.duration > 0)
  let process = try service(at: tmp, port: 0)
  let log = Pipe()
  process.standardOutput = log
  try process.run()
  defer {
    if process.isRunning { process.terminate() }
    process.waitUntilExit()
  }
  let output = String(decoding: log.fileHandleForReading.availableData, as: UTF8.self)
  guard let range = output.range(of: #"http://127\.0\.0\.1:\d+"#, options: .regularExpression)
  else { throw URLError(.cannotConnectToHost) }
  let base = String(output[range])
  for path in [
    "/api/office", "/", "/villa.js", "/desktop-audio.js", "/three/build/three.module.js",
    "/@pixiv/three-vrm/lib/three-vrm.module.min.js", "/models/cast/aki.vrm",
  ] {
    let data = try Data(contentsOf: URL(string: base + path)!)
    guard data.count > 100 else { throw URLError(.badServerResponse) }
    if path == "/api/office" {
      let office = try JSONSerialization.jsonObject(with: data) as? [String: Any]
      guard office?["demo"] as? Bool == true, office?["canBind"] as? Bool == true,
        office?["chatEnabled"] as? Bool != true
      else { throw URLError(.badServerResponse) }
    }
  }
  if CommandLine.arguments.contains("--webview") {
    // Use a detached view with an ephemeral store. No NSWindow or audio output.
    NSApplication.shared.setActivationPolicy(.prohibited)
    let host = Host()
    host.process = process
    port = URL(string: base)!.port!
    host.configureView()
    host.web.load(URLRequest(url: URL(string: base + "/")!))
    let deadline = Date().addingTimeInterval(24)
    var result = ""
    var pending = false
    while Date() < deadline && (result != "ready" || !host.receivedReport) {
      RunLoop.current.run(until: Date().addingTimeInterval(0.25))
      if pending { continue }
      pending = true
      host.web.evaluateJavaScript(
        """
          (() => {
            if (window.probeOK) return 'ready'
            const view=document.getElementById('viewport')
            if (view?.dataset.view !== 'house' || !(Number(view.dataset.count)>0))
              return window.probeError || document.getElementById('loadScene')?.textContent || 'loading'
            if (window.probeSent) return window.probeError || 'waiting for bridge'
            if (!window.demoEvents || !window.lastSnapshot) return 'waiting for initial event'
            if (!document.hidden) return 'expected a hidden test view'
            window.probeSent=true
            const data=JSON.parse(window.lastSnapshot)
            window.demoEvents.close()
            const agent=data.agents[0]
            const issue={id:'qa',agentId:agent.id,status:'blocked',title:'QA503'}
            data.issues.push(issue)
            agent.blocked.push(issue)
            data.updatedAt=new Date(Date.parse(data.updatedAt)+1000).toISOString()
            window.demoEvents.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}))
            window.webkit.messageHandlers.tideAudio.postMessage({action:'silence'}).then(v=>window.probeOK=v)
            return 'waiting for bridge'
          })()
        """
      ) { value, error in
        result = value as? String ?? error?.localizedDescription ?? ""
        pending = false
      }
    }
    guard result == "ready", host.receivedReport else {
      print("Detached WebKit failed:", result, "chimes", host.chimes, "reports", host.reports)
      throw URLError(.cannotLoadFromNetwork)
    }
    print(
      "OK: hidden WKWebView, WebGL villa, simulated blocker delivered one chime and one voice request"
    )
  }
  print("OK: bundled read-only demo, WebGL assets, voice clip, four chimes, URL restrictions")
}

final class Host: NSObject, NSApplicationDelegate, WKNavigationDelegate,
  WKScriptMessageHandlerWithReply, WKUIDelegate, WKDownloadDelegate
{
  let audio = Audio(root: sounds)
  var process: Process?
  var window: NSWindow!
  var web: WKWebView!
  var original: NSRect?
  var quitting = false
  let output = Pipe()
  var chimes = 0
  var reports = 0
  var receivedReport: Bool { chimes == 1 && reports == 1 }
  func configureView() {
    let config = WKWebViewConfiguration()
    config.preferences.isElementFullscreenEnabled = true
    config.preferences.inactiveSchedulingPolicy = .throttle
    if testing {
      config.websiteDataStore = .nonPersistent()
      config.userContentController.addUserScript(
        WKUserScript(
          source: """
              for(const name of ["effects","ambience","reactions"])localStorage.setItem("atm.sound."+name,"off")
              window.EventSource=class extends EventSource {
                constructor(...args) {
                  super(...args)
                  if (args[0] !== "/api/events") return
                  window.demoEvents=this
                  this.addEventListener("message",e=>window.lastSnapshot=e.data)
                }
              }
              window.addEventListener('error',e=>window.probeError=e.message)
              window.addEventListener('unhandledrejection',e=>window.probeError=String(e.reason))
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    config.userContentController.addScriptMessageHandler(
      self, contentWorld: .page, name: "tideAudio")
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 1100, height: 740), configuration: config)
    web.navigationDelegate = self
    web.uiDelegate = self
    audio.didEnd = { [weak self] id in
      DispatchQueue.main.async {
        self?.web.evaluateJavaScript(
          "window.dispatchEvent(new CustomEvent('tidenest-voice-end',{detail:\(id)}))")
      }
    }
  }
  func applicationDidFinishLaunching(_ notification: Notification) {
    configureView()
    window = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1250, height: 790),
      styleMask: [.titled, .resizable, .miniaturizable, .closable], backing: .buffered, defer: false
    )
    window.minSize = NSSize(width: 390, height: 390)
    window.title = "TideNest"
    window.isReleasedWhenClosed = false
    window.contentView = web
    window.center()
    menu()
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
    do {
      let directory = try FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true
      ).appendingPathComponent("TideNest")
      let child = try service(at: directory, port: port)
      process = child
      child.standardOutput = output
      child.terminationHandler = { [weak self] _ in DispatchQueue.main.async { self?.failed() } }
      try child.run()
      DispatchQueue.global().async { [weak self] in
        guard let output = self?.output else { return }
        // Wait for this child to bind the port. Never attach to an existing listener.
        while true {
          let line = output.fileHandleForReading.availableData
          if line.isEmpty { break }
          if String(decoding: line, as: UTF8.self).contains(address + " ") {
            DispatchQueue.main.async {
              guard self?.process?.isRunning == true else { return }
              self?.web.load(URLRequest(url: URL(string: address + "/")!))
            }
            break
          }
        }
      }
    } catch { failed() }
  }
  func menu() {
    let bar = NSMenu()
    func add(_ title: String) -> NSMenu {
      let item = NSMenuItem()
      bar.addItem(item)
      let menu = NSMenu(title: title)
      item.submenu = menu
      return menu
    }
    let app = add("TideNest")
    app.addItem(
      withTitle: "Hide TideNest", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    app.addItem(
      withTitle: "Quit TideNest", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"
    )
    let edit = add("Edit")
    for (title, key, action) in [
      ("Undo", "z", "undo:"), ("Cut", "x", "cut:"), ("Copy", "c", "copy:"),
      ("Paste", "v", "paste:"), ("Select All", "a", "selectAll:"),
    ] {
      edit.addItem(withTitle: title, action: Selector(action), keyEquivalent: key)
    }
    let view = add("Window")
    view.addItem(withTitle: "Mini window", action: #selector(toggle(_:)), keyEquivalent: "p")
      .keyEquivalentModifierMask = [.command, .shift]
    view.addItem(
      withTitle: "Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f"
    ).keyEquivalentModifierMask = [.control, .command]
    view.addItem(
      withTitle: "Minimize", action: #selector(NSWindow.miniaturize(_:)), keyEquivalent: "m")
    view.addItem(
      withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    NSApp.mainMenu = bar
  }
  @objc func toggle(_ item: NSMenuItem) {
    guard !window.styleMask.contains(.fullScreen), let area = window.screen?.visibleFrame else {
      return
    }
    if let frame = original {
      window.level = .normal
      window.setFrame(frame, display: true, animate: true)
      original = nil
      item.state = .off
    } else {
      original = window.frame
      window.level = .floating
      window.setFrame(
        NSRect(x: area.maxX - 488, y: area.maxY - 538, width: 468, height: 518), display: true,
        animate: true)
      item.state = .on
    }
  }
  func failed() {
    guard !quitting else { return }
    quitting = true
    web.stopLoading()
    let alert = NSAlert()
    alert.messageText = "TideNest could not keep the local service running."
    alert.informativeText = "Check that port \(port) is free and reopen the app."
    alert.runModal()
    NSApp.terminate(nil)
  }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func applicationWillTerminate(_ notification: Notification) {
    quitting = true
    audio.reset()
    if let p = process, p.isRunning { p.terminate() }
  }
  func userContentController(
    _ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
    replyHandler: @escaping (Any?, String?) -> Void
  ) {
    let origin = message.frameInfo.securityOrigin
    guard process?.isRunning == true, message.frameInfo.isMainFrame, origin.protocol == "http",
      origin.host == "127.0.0.1", origin.port == port, let body = message.body as? [String: Any]
    else {
      replyHandler(false, nil)
      return
    }
    // Stop the self-test immediately before playback. Check actual delivery
    // of the synthetic task title and signal, without changing system volume.
    if testing && (body["action"] as? String) != "silence" {
      if let level = body["level"] as? NSNumber, level.doubleValue > 0 {
        if body["action"] as? String == "chime", body["kind"] as? String == "blocked" {
          chimes += 1
        }
        if body["action"] as? String == "voice", let text = body["text"] as? String,
          text.contains("QA503")
        {
          reports += 1
        }
      }
      replyHandler(true, nil)
      return
    }
    replyHandler(audio.handle(body), nil)
  }
  func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
    audio.reset()
  }
  func webView(
    _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    let url = action.request.url
    if action.shouldPerformDownload, action.sourceFrame.isMainFrame,
      url?.absoluteString.hasPrefix("blob:" + address + "/") == true
    {
      decisionHandler(.download)
    } else if trusted(url), process?.isRunning == true {
      decisionHandler(.allow)
    } else {
      decisionHandler(.cancel)
      if action.navigationType == .linkActivated, let url, url.scheme == "https" {
        NSWorkspace.shared.open(url)
      }
    }
  }
  func webView(
    _ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload
  ) { download.delegate = self }
  func download(
    _ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
    completionHandler: @escaping (URL?) -> Void
  ) {
    guard ["txt", "png"].contains((suggestedFilename as NSString).pathExtension.lowercased()) else {
      completionHandler(nil)
      return
    }
    let save = NSSavePanel()
    save.nameFieldStringValue = (suggestedFilename as NSString).lastPathComponent
    save.beginSheetModal(for: window) { result in completionHandler(result == .OK ? save.url : nil)
    }
  }
  func webView(
    _ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void
  ) {
    let alert = NSAlert()
    alert.messageText = message
    alert.addButton(withTitle: "OK")
    alert.addButton(withTitle: "Cancel")
    alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
  }
}
if testing {
  do { try selfTest() } catch {
    print("Self-test failed:", error)
    exit(1)
  }
} else {
  let app = NSApplication.shared
  let host = Host()
  app.setActivationPolicy(.regular)
  app.delegate = host
  app.run()
}
