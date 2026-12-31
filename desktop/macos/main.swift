import AVFoundation
import AppKit
import UserNotifications
import WebKit
import UniformTypeIdentifiers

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
  if !testing {
    p.environment?["TIDENEST_MAC_EVENTS"] = "1"
    let env = ProcessInfo.processInfo.environment
    p.environment?["TIDENEST_SPEECH_DISABLED"] = env["TIDENEST_SPEECH_DISABLED"]
    for key in ["ATM_SPEECH_DISABLED", "AZURE_SPEECH_KEY", "AZURE_SPEECH_REGION", "AZURE_SPEECH_ENDPOINT"] {
      p.environment?[key] = env[key]
    }
    // Finder launches have no shell variables. Keep credentials outside the signed bundle.
    var config = directory.appendingPathComponent(".env.azure")
    let dist = Bundle.main.bundleURL.deletingLastPathComponent()
    let project = dist.deletingLastPathComponent()
    if !FileManager.default.fileExists(atPath: config.path), dist.lastPathComponent == "dist",
      FileManager.default.fileExists(atPath: project.appendingPathComponent("desktop/macos/build.sh").path) {
      config = project.appendingPathComponent(".env.azure")
    }
    p.environment?["TIDENEST_SPEECH_FILE"] = config.path
  }
  return p
}

// Test the packaged runtime without opening a window or reading a user's workspace.
func selfTest() throws {
  // Optional read-only check against a running Music. No playback commands or
  // track details in the log. Normal self-tests never request Automation.
  if CommandLine.arguments.contains("--music-read") {
    NSApplication.shared.setActivationPolicy(.accessory)
    let bridge = MusicBridge()
    defer { bridge.disconnect() }
    for action in ["connect", "sync", "artwork", "library"] {
      var response: [String: Any]?
      bridge.handle(["action": action], launch: false) { result, _ in
        response = result as? [String: Any] ?? [:]
      }
      let until = Date().addingTimeInterval(90)
      while response == nil && Date() < until {
        RunLoop.current.run(until: Date().addingTimeInterval(0.05))
      }
      guard let response, response["error"] == nil else {
        print("Music check:", response?["error"] as? String ?? "timeout")
        throw URLError(.cannotConnectToHost)
      }
      if action == "library" {
        print("Music playlists:", (response["items"] as? [[String:Any]])?.count ?? 0)
      } else if action == "artwork" {
        print("Music cover available:", (response["artwork"] as? String)?.isEmpty == false)
      } else {
        guard response["playing"] is Bool, response["volume"] is Int else {
          throw URLError(.cannotParseResponse)
        }
        print("OK: Music", action, "track available:", (response["title"] as? String)?.isEmpty == false,
          "position available:", response["position"] != nil)
      }
    }
    return
  }
  precondition(MusicCommand(["action":"playlist", "index":0, "name":"QA"]) == nil)
  precondition(MusicCommand(["action":"playlist", "index":1, "name":"QA"]) == .playlist(1,"QA"))
  precondition(MusicCommand(["action": "open", "url": "file:///"]) == nil)
  precondition(MusicCommand(["action": "station", "station": "../other"]) == nil)
  precondition(MusicCommand(["action": "station", "station": "piano"]) == .station(StationPlayer.url("piano")!))
  precondition(MusicCommand(["action": "volume", "value": 101.0]) == nil)
  precondition(MusicCommand(["action": "seek", "value": -0.1]) == nil)
  precondition(MusicCommand(["action": "volume", "value": NSNumber(value: 59)]) == .volume(59))
  precondition(MusicCommand(["action": "seek", "value": 42.25]) == .seek(42.25))
  precondition(Bundle.main.object(forInfoDictionaryKey: "NSAppleEventsUsageDescription") != nil)
  var duck = MusicDucking()
  precondition(duck.lower(0) == nil && duck.lower(64) == 16)
  precondition(duck.lower(16) == nil && duck.display(16) == 64)
  precondition(duck.restore(16) == 64 && !duck.active)
  precondition(duck.lower(80) == 20 && duck.restore(35) == nil)
  precondition(duck.lower(80) == 20 && duck.display(50) == 50 && duck.restore(20) == nil)
  print("OK: Music command, voice ducking, manual volume, position and station restrictions")
  precondition(WindowMode.resolve(visible: false, mini: true) == .hidden)
  precondition(WindowMode.resolve(visible: true, mini: true) == .mini)
  precondition(WindowMode.resolve(visible: true, mini: false) == .main)
  precondition(OfficeEvent(line: "TIDENEST_EVENT:blocked") == .blocked)
  precondition(OfficeEvent(line: "TIDENEST_EVENT:blocked:private") == nil)
  let preview = LocalNotice.request(nil)
  let real = LocalNotice.request(.blocked)
  precondition(preview.identifier != real.identifier && preview.content.sound == nil)
  precondition(
    preview.content.body.contains("测试") && real.content.body == OfficeEvent.blocked.summary)
  for enabled in [false, true] {
    for focused in [false, true] {
      for muted in [false, true] {
        let post = OfficeEvent.failure.shouldPost(enabled: enabled, focused: focused, muted: muted)
        precondition(post == (enabled && !focused && !muted))
        precondition(
          LocalNotice.present(id: real.identifier, enabled: enabled, muted: muted, focused: focused)
            == post)
        precondition(
          LocalNotice.present(
            id: preview.identifier, enabled: enabled, muted: muted, focused: focused)
            == (enabled && !muted))
      }
    }
  }
  print("OK: window modes, notification categories, silent preview, opt-in and mute policy")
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
    // Use an ephemeral store. No visible window or audio output.
    let testFullscreen = CommandLine.arguments.contains("--fullscreen")
    NSApplication.shared.setActivationPolicy(testFullscreen ? .accessory : .prohibited)
    if testFullscreen { NSApp.finishLaunching() }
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
            data.schedules.push({id:'qa-plan',agentId:agent.id,status:'active',title:'QA504',nextRunAt:data.updatedAt})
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
    // Exercise the real close delegate without activating or presenting a window.
    host.window = TideWindow(
      contentRect: host.web.frame, styleMask: [.titled, .closable],
      backing: .buffered, defer: false)
    host.window.isReleasedWhenClosed = false
    host.window.delegate = host
    host.window.contentView = host.web
    precondition(!host.windowShouldClose(host.window))
    precondition(!host.applicationShouldTerminateAfterLastWindowClosed(NSApp))
    precondition(!host.window.isVisible && process.isRunning)
    let afterClose = try Data(contentsOf: URL(string: base + "/api/office")!)
    precondition(afterClose.count > 100)
    host.pendingInbox = true
    host.deliverInbox()
    var opened = false
    host.web.evaluateJavaScript("document.getElementById('reports').open") { value, _ in
      opened = value as? Bool == true
    }
    let limit = Date().addingTimeInterval(4)
    while !opened && Date() < limit {
      RunLoop.current.run(until: Date().addingTimeInterval(0.05))
    }
    guard opened else { throw URLError(.cannotDecodeContentData) }
    print("OK: close hides, child remains available, native inbox action opens reports")
    var memberCheck: Bool?
    host.web.evaluateJavaScript(
      """
        (() => {
          const find = selector => document.querySelector(selector)
          if (!find("#workspaceButton") || !find('[data-section="workspace"]') ||
              !find('[data-record="piano"]') || !find("#audioFiles") ||
              !find(".fmDeck #radioState") || find("#radio a") ||
              find('[data-shelf="books"] button') || !find('[data-shelf="space"] button')) return false
          if (!find("#briefs") || !find('[data-kind="in_progress"]') ||
              !window.webkit?.messageHandlers?.tideWindow) return false
          window.tideFullscreen = true
          window.dispatchEvent(new Event("tidenest-window"))
          if (find("#expand").getAttribute("aria-pressed") !== "true") return false
          window.tideEscape()
          if (find("#reports").open || !window.tideFullscreen) return false
          find("#briefs").click()
          window.tideFullscreen = false
          window.dispatchEvent(new Event("tidenest-window"))
          if (find("#walkExpand").getAttribute("aria-pressed") !== "false") return false
          const notice = [...document.querySelectorAll('#reportList button')]
            .find(b => b.textContent.includes('QA503'))
          notice?.click()
          find('#memberTabs [data-tab="plans"]')?.click()
          if (!find('#memberInfo')?.textContent.includes('QA504')) return false
          find('#memberTabs [data-tab="runs"]')?.click()
          find('.workTools button')?.click()
          const input = find('.workTools input')
          input.value = 'qa503'
          input.dispatchEvent(new Event('input'))
          const rows = document.querySelectorAll('#memberInfo .workRow')
          return rows.length === 1 && rows[0].textContent.includes('QA503')
        })()
      """
    ) { value, _ in
      memberCheck = value as? Bool ?? false
    }
    let memberLimit = Date().addingTimeInterval(4)
    while memberCheck == nil && Date() < memberLimit {
      RunLoop.current.run(until: Date().addingTimeInterval(0.05))
    }
    guard memberCheck == true else { throw URLError(.cannotDecodeContentData) }
    print("OK: member schedule and task search in WKWebView")
    var musicCheck: Bool?
    host.web.callAsyncJavaScript(
      """
        const find = id => document.getElementById(id)
        const toggle = find('fmConnect')
        if (!toggle || !window.webkit.messageHandlers.tideMusic) return false
        const waitFor = async check => {
          for (let i = 0; i < 30; ++i) {
            if (check()) return true
            await new Promise(resolve => setTimeout(resolve, 30))
          }
          return false
        }
        toggle.click()
        if (!await waitFor(() => find('radio').dataset.playing === 'music')) return false
        if (find('fmTitle').textContent !== 'QA Music' || find('macVolume').value !== '61'
            || find('fmSeek').value !== '15.5' || find('fmSeek').hidden) return false
        find('listen').click()
        if (!await waitFor(() => find('listen').getAttribute('aria-pressed') === 'false')) return false
        toggle.click()
        return find('macVolume').hidden && !find('musicVolume').hidden && find('fmSeek').hidden
      """, arguments: [:], in: nil, in: .page
    ) { result in
      musicCheck = (try? result.get() as? Bool) ?? false
    }
    let musicLimit = Date().addingTimeInterval(8)
    while musicCheck == nil && Date() < musicLimit {
      RunLoop.current.run(until: Date().addingTimeInterval(0.05))
    }
    guard musicCheck == true else { throw URLError(.cannotParseResponse) }
    print("OK: simulated Music connect, playback, progress, volume, pause and disconnect in WKWebView")
    if testFullscreen { try host.testFullscreenEscape() }
    var returnCheck: String?
    host.web.callAsyncJavaScript(
      """
        const find = selector => document.querySelector(selector)
        const wait = async selector => {
          for (let i = 0; i < 40; i++) {
            if (find(selector)?.getClientRects().length) return true
            await new Promise(resolve => setTimeout(resolve, 50))
          }
          return false
        }
        find('#talk[open]')?.close()
        const data = JSON.parse(window.lastSnapshot)
        data.updatedAt = new Date(Date.parse(data.updatedAt)+2000).toISOString()
        const issue = {id:'digest-qa',title:'Digest QA',status:'done',agentId:data.agents[0].id,
          updatedAt:data.updatedAt,priority:'low'}
        data.issues.push(issue)
        Object.assign(data, {demo:false,canBind:true,binding:{scope:'fixture',label:'QA'}})
        const {workspaceStatus} = await import('/workspace.js')
        workspaceStatus({...data, canBind:false})
        const fetch = window.fetch
        window.fetch = (url, init) => url !== '/api/desk' ? fetch(url,init) :
          Promise.resolve(Response.json({token:'test',issue,comments:[],runs:[],timeline:[],messages:[],skills:[],items:[{type:"text",text:"QA action"}]}))
        window.demoEvents.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(data)}))
        find('#briefs').click()
        find('#reportTeam').click()
        if (!await wait('#desk .teamPerson')) return 'missing team overview'
        find('#desk .teamPerson').click()
        if (!await wait('#desk .teamSide textarea')) return 'missing team chat'
        if (!await wait('#desk .teamFace canvas')) return 'missing portrait'
        find('#desk .deskNav [data-view="agent"]').click()
        if (!await wait('#desk .deskPage:not([inert]) .memberTrigger')) return 'missing member picker'
        find('#desk .memberTrigger').click()
        if (!await wait('#desk .memberOptions [aria-current]')) return 'missing selected member'
        const search = find('#desk .memberMenu input')
        search.value = data.agents[1].name
        search.dispatchEvent(new Event('input'))
        const choice = [...document.querySelectorAll('#desk .memberOptions button')].find(b=>b.title===search.value)
        if (!choice) return 'missing filtered member'
        choice.click()
        if (!await wait('#desk .deskPage:not([inert]) .memberTrigger') || find('#desk .memberTrigger').title!==data.agents[1].name)
          return 'member selection not applied: '+find('#desk .deskNote')?.textContent
        find('#desk .deskHead button').click()
        await new Promise(resolve => setTimeout(resolve, 80))
        find('#openDigest').click()
        const task = [...document.querySelectorAll('#digestItems button')].find(b=>b.textContent.includes(issue.title))
        if (!task) return 'missing brief item'
        task.click()
        if (!await wait('#taskEditor .issueFields')) return 'missing detail'
        find('#desk .deskHead button').click()
        if (!await wait('#reports[open] #taskFilter')) return 'missing filters'
        if (!await wait('#reportList button')) return 'missing rows'
        return 'ok'
      """, arguments: [:], in: nil, in: .page
    ) { result in
      do { returnCheck = try result.get() as? String } catch { returnCheck = String(describing: error) }
    }
    let returnLimit = Date().addingTimeInterval(8)
    while returnCheck == nil && Date() < returnLimit {
      RunLoop.current.run(until: Date().addingTimeInterval(0.05))
    }
    guard returnCheck == "ok" else {
      print("Daily brief navigation:", returnCheck ?? "timeout")
      throw URLError(.cannotParseResponse)
    }
    print("OK: team overview, portrait, member search and selection, chat input, daily brief and return to task list in WKWebView")
    print(
      "OK: hidden WKWebView, WebGL villa, simulated blocker delivered one chime and one voice request"
    )
  }
  print("OK: bundled read-only demo, WebGL assets, voice clip, four chimes, URL restrictions")
}

// Let WebKit handle Escape (dialog, popover, walk controls). AppKit's
// fallback cancel action would otherwise leave the full-screen Space.
final class TideWindow: NSWindow {
  override func toggleFullScreen(_ sender: Any?) {
    if let event = NSApp.currentEvent, event.type == .keyDown, event.keyCode == 53 { return }
    super.toggleFullScreen(sender)
  }
  override func keyDown(with event: NSEvent) {
    // Only unhandled events reach the window after the first responder.
    if event.isARepeat && [14, 7].contains(event.keyCode)
      && event.modifierFlags.intersection([.command, .control, .option]).isEmpty { return }
    if styleMask.contains(.fullScreen) && event.keyCode == 53 { return }
    super.keyDown(with: event)
  }
  override func cancelOperation(_ sender: Any?) {
    if !styleMask.contains(.fullScreen) { super.cancelOperation(sender) }
  }
}

final class Host: NSObject, NSApplicationDelegate, WKNavigationDelegate,
  WKScriptMessageHandlerWithReply, WKUIDelegate, WKDownloadDelegate
{
  lazy var resident = Resident()
  var pendingInbox = false
  var miniItem: NSMenuItem?
  let audio = Audio(root: sounds)
  var process: Process?
  var window: NSWindow!
  var web: WKWebView!
  let station = StationPlayer()
  let music = MusicBridge()
  var escapeMonitor: Any?
  var lookMonitor: Any?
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
    config.userContentController.addScriptMessageHandler(
      self, contentWorld: .page, name: "tideWindow")
    config.userContentController.addScriptMessageHandler(
      self, contentWorld: .page, name: "tideRadio")
    config.userContentController.addScriptMessageHandler(
      self, contentWorld: .page, name: "tideMusic")
    station.changed = { [weak self] id, state in
      self?.web.evaluateJavaScript(
        "window.dispatchEvent(new CustomEvent('tidenest-radio',{detail:{id:\(id),state:'\(state)'}}))")
    }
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
  // Opt-in integration check. Send keys only to our temporary demo window.
  func testFullscreenEscape() throws {
    func pump(_ seconds: Double) {
      let until = Date().addingTimeInterval(seconds)
      while Date() < until {
        if let e = NSApp.nextEvent(matching: .any, until: Date().addingTimeInterval(0.02),
          inMode: .default, dequeue: true) { NSApp.sendEvent(e) }
        NSApp.updateWindows()
        RunLoop.current.run(until: Date().addingTimeInterval(0.01))
      }
    }
    window.styleMask.insert(.resizable)
    window.collectionBehavior = [.fullScreenPrimary]
    installEscapeMonitor()
    defer {
      if let escapeMonitor { NSEvent.removeMonitor(escapeMonitor) }
      window.orderOut(nil)
    }
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
    pump(0.4)
    window.toggleFullScreen(nil)
    pump(1.6)
    guard window.isKeyWindow && window.styleMask.contains(.fullScreen) else {
      print("Unable to activate the full-screen test window")
      throw URLError(.cannotLoadFromNetwork)
    }
    web.evaluateJavaScript("document.querySelector('#talk').close();document.querySelector('#briefs').click()")
    pump(0.5)
    func check(_ open: Bool) throws {
      var result: Bool?
      web.evaluateJavaScript("document.querySelector('#reports').open") { value,error in
        if let error { print("Panel check:",error) }
        result = value as? Bool
      }
      let deadline = Date().addingTimeInterval(8)
      while result == nil && Date() < deadline { pump(0.05) }
      guard result == open && window.styleMask.contains(.fullScreen) else {
        print("Unexpected task panel or full-screen state", open, result as Any, window.styleMask)
        throw URLError(.cannotDecodeContentData)
      }
    }
    try check(true)
    for _ in 0..<2 {
      for type in [NSEvent.EventType.keyDown, .keyUp] {
        let key = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: [],
          timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber,
          context: nil, characters: "\u{1b}", charactersIgnoringModifiers: "\u{1b}",
          isARepeat: false, keyCode: 53)!
        NSApp.sendEvent(key)
      }
      pump(0.6)
      try check(false)
    }
    window.toggleFullScreen(nil)
    pump(1.3)
    guard !window.styleMask.contains(.fullScreen) else { throw URLError(.cannotDecodeContentData) }
    print("OK: AppKit Escape closed the task panel, both key presses preserved full screen")
  }
  func installEscapeMonitor() {
    // Consume Escape before AppKit resolves the full-screen menu shortcut.
    // Native sheets, text composition and other windows retain their own keys.
    escapeMonitor = NSEvent.addLocalMonitorForEvents(matching: [.keyDown, .keyUp]) {
      [weak self] event in
      guard let self, let window = self.window, window.isKeyWindow,
        event.window === window, window.attachedSheet == nil,
        window.styleMask.contains(.fullScreen), event.keyCode == 53,
        event.modifierFlags.intersection([.command, .option, .control]).isEmpty
      else { return event }
      if event.type == .keyDown && !event.isARepeat {
        if let input = window.firstResponder as? NSTextInputClient, input.hasMarkedText() {
          input.unmarkText()
        } else {
          self.web.evaluateJavaScript("window.tideEscape?.()")
        }
      }
      return nil
    }
  }
  func applicationDidFinishLaunching(_ notification: Notification) {
    configureView()
    window = TideWindow(
      contentRect: NSRect(x: 0, y: 0, width: 1250, height: 790),
      styleMask: [.titled, .resizable, .miniaturizable, .closable], backing: .buffered, defer: false
    )
    window.minSize = NSSize(width: 390, height: 390)
    window.title = "TideNest"
    window.isReleasedWhenClosed = false
    window.contentView = web
    installEscapeMonitor()
    window.center()
    menu()
    setupResident()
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
        // Drain all complete lines, including events after the ready line.
        var buffer = Data()
        var ready = false
        while true {
          let chunk = output.fileHandleForReading.availableData
          if chunk.isEmpty { break }
          buffer.append(chunk)
          while let end = buffer.firstIndex(of: 10) {
            let line = String(decoding: buffer[..<end], as: UTF8.self)
            buffer.removeSubrange(...end)
            if !ready && line.contains(address + " ") {
              ready = true
              DispatchQueue.main.async { [weak self] in
                guard self?.process?.isRunning == true else { return }
                self?.web.load(URLRequest(url: URL(string: address + "/")!))
              }
            } else if ready, let event = OfficeEvent(line: line) {
              DispatchQueue.main.async { [weak self] in self?.receive(event) }
            }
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
    miniItem = view.addItem(
      withTitle: "Mini window", action: #selector(toggle(_:)), keyEquivalent: "p")
    miniItem?.keyEquivalentModifierMask = [.command, .shift]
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
      miniItem?.state = .off
    } else {
      original = window.frame
      window.level = .floating
      window.setFrame(
        NSRect(x: area.maxX - 488, y: area.maxY - 538, width: 468, height: 518), display: true,
        animate: true)
      miniItem?.state = .on
    }
    syncMode()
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
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
  func applicationWillTerminate(_ notification: Notification) {
    releaseLook()
    if let escapeMonitor { NSEvent.removeMonitor(escapeMonitor) }
    quitting = true
    resident.removeShortcut()
    music.disconnect(wait: true)
    station.stop()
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
    if message.name == "tideMusic" {
      if testing {
        // Exercise the native reply path without launching Music or prompting for Automation.
        let command = MusicCommand(body)
        if command == .connect || command == .pause {
          replyHandler(["title": "QA Music", "playing": command == .connect, "artist": "QA",
            "position": 15.5, "duration": 120, "volume": 61], nil)
        } else { replyHandler(false, nil) }
      } else { music.handle(body, reply: replyHandler) }
      return
    }
    if message.name == "tideRadio" {
      replyHandler(!testing && station.handle(body), nil)
      return
    }
    if message.name == "tideWindow" {
      if body["action"] as? String == "look", let capture = body["capture"] as? Bool {
        if !capture { releaseLook(notify: false) }
        replyHandler(!capture || captureLook(), nil)
        return
      }
      guard body["action"] as? String == "fullscreen", let window else {
        replyHandler(false, nil)
        return
      }
      if !testing {
        if let frame = original {
          window.level = .normal
          window.setFrame(frame, display: true)
          original = nil
          miniItem?.state = .off
        }
        window.toggleFullScreen(nil)
      }
      replyHandler(true, nil)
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
    if !testing && resident.muted {
      // Acknowledge muted requests so the Web player does not fall back to audio.
      replyHandler(true, nil)
      if body["action"] as? String == "voice", let id = body["id"] as? Int {
        audio.didEnd?(id)
      }
      return
    }
    replyHandler(audio.handle(body), nil)
  }
  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
  ) {
    guard trusted(frame.request.url), !testing else { completionHandler(nil); return }
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [.audio]
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.canChooseDirectories = false
    panel.beginSheetModal(for: window) { result in
      completionHandler(result == .OK ? panel.urls : nil)
    }
  }
  func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
    releaseLook()
    music.disconnect()
    station.stop()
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
