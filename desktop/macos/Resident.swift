import AppKit
import Carbon.HIToolbox
import ServiceManagement
import UserNotifications
import WebKit

enum WindowMode: String {
  case main, mini, hidden

  static func resolve(visible: Bool, mini: Bool) -> Self {
    visible ? (mini ? .mini : .main) : .hidden
  }
}

// Only accept the fixed vocabulary written by our local Node child.
enum OfficeEvent: String {
  case blocked, failure, in_review, done

  init?(line: String) {
    let prefix = "TIDENEST_EVENT:"
    guard line.hasPrefix(prefix) else { return nil }
    self.init(rawValue: String(line.dropFirst(prefix.count)))
  }

  var summary: String {
    switch self {
    case .blocked: return "有任务遇到阻塞"
    case .failure: return "有任务执行失败"
    case .in_review: return "有任务等待评审"
    case .done: return "有任务已完成"
    }
  }

  func shouldPost(enabled: Bool, focused: Bool, muted: Bool) -> Bool {
    enabled && !focused && !muted
  }
}

enum LocalNotice {
  static let previewID = "TideNest.notification-preview"

  static func request(_ event: OfficeEvent?) -> UNNotificationRequest {
    let content = UNMutableNotificationContent()
    content.title = "TideNest"
    content.body = event?.summary ?? "通知测试 · 点击打开任务管理"
    content.sound = nil
    return UNNotificationRequest(
      identifier: event == nil ? previewID : UUID().uuidString, content: content, trigger: nil)
  }

  static func present(id: String, enabled: Bool, muted: Bool, focused: Bool) -> Bool {
    enabled && !muted && (!focused || id == previewID)
  }
}

final class Resident {
  let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
  let center = UNUserNotificationCenter.current()
  var mode: WindowMode?
  var hotKey: EventHotKeyRef?
  var handler: EventHandlerRef?
  var unseen = false
  var notifications: Bool {
    get { UserDefaults.standard.bool(forKey: "nativeNotifications") }
    set { UserDefaults.standard.set(newValue, forKey: "nativeNotifications") }
  }
  var muted: Bool {
    get { UserDefaults.standard.bool(forKey: "muteNativeAlerts") }
    set { UserDefaults.standard.set(newValue, forKey: "muteNativeAlerts") }
  }

  func showBadge(_ on: Bool) {
    unseen = on
    let symbol = on ? "bell.badge.fill" : "water.waves"
    status.button?.image = NSImage(systemSymbolName: symbol, accessibilityDescription: "TideNest")
    status.button?.toolTip = on ? "TideNest · 有新动态" : "TideNest"
  }

  func removeShortcut() {
    if let hotKey { UnregisterEventHotKey(hotKey) }
    if let handler { RemoveEventHandler(handler) }
    hotKey = nil
    handler = nil
  }

  func installShortcut() -> Bool {
    let key = EventHotKeyID(signature: 0x5449_4445, id: 1)
    var type = EventTypeSpec(
      eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    let result = InstallEventHandler(
      GetApplicationEventTarget(),
      { _, event, _ in
        var id = EventHotKeyID()
        guard let event,
          GetEventParameter(
            event, EventParamName(kEventParamDirectObject),
            EventParamType(typeEventHotKeyID), nil, MemoryLayout<EventHotKeyID>.size, nil, &id)
            == noErr,
          id.signature == 0x5449_4445, id.id == 1
        else { return OSStatus(eventNotHandledErr) }
        DispatchQueue.main.async { (NSApp.delegate as? Host)?.switchWindow() }
        return noErr
      }, 1, &type, nil, &handler)
    guard result == noErr,
      RegisterEventHotKey(
        UInt32(kVK_ANSI_T), UInt32(cmdKey | optionKey),
        key, GetApplicationEventTarget(), 0, &hotKey) == noErr
    else {
      removeShortcut()
      return false
    }
    return true
  }
}

extension Host: NSWindowDelegate, NSMenuDelegate, UNUserNotificationCenterDelegate {
  func setupResident() {
    window.delegate = self
    let menu = NSMenu()
    menu.delegate = self
    resident.status.menu = menu
    resident.showBadge(false)
    resident.center.delegate = self
    if UserDefaults.standard.bool(forKey: "useShowShortcut") {
      _ = resident.installShortcut()
    }
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(wake), name: NSWorkspace.didWakeNotification, object: nil)
  }

  func menuNeedsUpdate(_ menu: NSMenu) {
    menu.removeAllItems()
    func action(_ title: String, _ selector: Selector, _ checked: Bool = false) {
      let row = menu.addItem(withTitle: title, action: selector, keyEquivalent: "")
      row.target = self
      row.state = checked ? .on : .off
    }
    action("打开 TideNest", #selector(reveal))
    action("任务管理", #selector(openInbox))
    action("切换工作区…", #selector(showWorkspaces))
    action(original == nil ? "切换到悬浮窗" : "恢复大窗口", #selector(miniFromMenu))
    action("隐藏窗口", #selector(hideWindow))
    menu.addItem(.separator())
    action("后台系统通知", #selector(toggleNotifications), resident.notifications)
    action("测试系统通知", #selector(previewNotification))
    action("暂停原生提醒和语音", #selector(toggleMute), resident.muted)
    action("全局显示或隐藏  ⌥⌘T", #selector(toggleShortcut), resident.hotKey != nil)
    let login = SMAppService.mainApp.status
    action(
      login == .requiresApproval ? "登录时启动（等待系统批准）" : "登录时启动",
      #selector(toggleLogin), login == .enabled || login == .requiresApproval)
    menu.addItem(.separator())
    action("退出 TideNest", #selector(quitApp))
  }

  @objc func toggleLogin() {
    let app = SMAppService.mainApp
    do {
      if app.status == .enabled || app.status == .requiresApproval {
        try app.unregister()
      } else {
        try app.register()
        if app.status == .requiresApproval { SMAppService.openSystemSettingsLoginItems() }
      }
    } catch { explain("无法修改登录项", error.localizedDescription) }
  }

  @objc func toggleShortcut() {
    if resident.hotKey != nil {
      resident.removeShortcut()
    } else if !resident.installShortcut() {
      explain("快捷键不可用", "请检查 ⌥⌘T 是否已被其他应用占用。")
    }
    UserDefaults.standard.set(resident.hotKey != nil, forKey: "useShowShortcut")
  }

  func explain(_ title: String, _ detail: String) {
    let alert = NSAlert()
    alert.messageText = title
    alert.informativeText = detail
    alert.runModal()
  }

  @objc func toggleNotifications() {
    if resident.notifications {
      resident.notifications = false
      resident.center.removeAllPendingNotificationRequests()
      resident.center.removeAllDeliveredNotifications()
      return
    }
    resident.center.requestAuthorization(options: [.alert]) { [weak self] granted, error in
      DispatchQueue.main.async {
        self?.resident.notifications = granted
        if !granted {
          self?.explain("未开启系统通知", error?.localizedDescription ?? "请在系统设置的通知中允许 TideNest 发送提醒。")
        }
      }
    }
  }

  @objc func previewNotification() {
    guard resident.notifications else {
      explain("系统通知尚未开启", "请先在菜单栏开启「后台系统通知」，再进行测试。")
      return
    }
    guard !resident.muted else {
      explain("提醒已暂停", "请先取消「暂停原生提醒和语音」，再进行测试。")
      return
    }
    resident.center.getNotificationSettings { [weak self] settings in
      DispatchQueue.main.async {
        guard let self, !self.quitting, self.resident.notifications, !self.resident.muted else {
          return
        }
        guard settings.authorizationStatus == .authorized && settings.alertSetting == .enabled
        else {
          self.explain("系统未允许横幅", "请在系统设置 → 通知 → TideNest 中允许通知并启用横幅。")
          return
        }
        self.postNotice(nil)
      }
    }
  }

  @objc func toggleMute() {
    resident.muted.toggle()
    if resident.muted { audio.reset(notify: true) }
  }
  @objc func quitApp() { NSApp.terminate(nil) }
  @objc func miniFromMenu() {
    reveal()
    toggle(NSMenuItem())
  }
  @objc func hideWindow() {
    releaseLook()
    window.orderOut(nil)
    syncMode()
  }
  @objc func reveal() {
    NSApp.unhide(nil)
    if window.isMiniaturized { window.deminiaturize(nil) }
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
    syncMode()
  }
  func switchWindow() {
    if window.isKeyWindow && NSApp.isActive { hideWindow() } else { reveal() }
  }

  @objc func showWorkspaces() {
    reveal()
    guard trusted(web.url) else { return }
    web.evaluateJavaScript(
      """
      (() => {
        const page = document.getElementById("tideView")?.contentDocument || document
        page.getElementById("workspaceButton")?.click()
      })()
      """)
  }

  @objc func openInbox() {
    reveal()
    pendingInbox = true
    deliverInbox()
  }

  func deliverInbox() {
    guard pendingInbox, !web.isLoading, trusted(web.url) else { return }
    guard let path = web.url?.path, path != "/", path != "/index.html" else { return }
    if path != "/villa.html" {
      web.load(URLRequest(url: URL(string: address + "/villa.html?view=house")!))
      return
    }
    pendingInbox = false
    web.evaluateJavaScript(
      """
      (() => {
        function show() {
          if (document.getElementById('reports')?.open) return;
          const busy = document.querySelector('dialog[open]');
          if (busy) busy.addEventListener('close', show, { once: true });
          else document.getElementById('briefs')?.click();
        }
        show();
      })()
      """)
  }

  func windowShouldClose(_ sender: NSWindow) -> Bool {
    if quitting { return true }
    hideWindow()
    return false
  }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    reveal()
    return true
  }
  func windowDidChangeOcclusionState(_ notification: Notification) { syncMode() }
  func windowDidMiniaturize(_ notification: Notification) { syncMode() }
  func windowDidDeminiaturize(_ notification: Notification) { syncMode() }
  func applicationDidHide(_ notification: Notification) { syncMode() }
  func applicationDidUnhide(_ notification: Notification) { syncMode() }
  func windowDidBecomeKey(_ notification: Notification) {
    if resident.unseen {
      resident.showBadge(false)
      resident.center.removeAllDeliveredNotifications()
    }
    syncMode()
  }

  func windowDidEnterFullScreen(_ notification: Notification) { syncMode(force: true) }
  func windowDidExitFullScreen(_ notification: Notification) { syncMode(force: true) }

  func syncMode(force: Bool = false) {
    guard let window, !testing else { return }
    let mode = WindowMode.resolve(
      visible: !NSApp.isHidden && window.isVisible && !window.isMiniaturized
        && window.occlusionState.contains(.visible), mini: original != nil)
    guard force || mode != resident.mode else { return }
    resident.mode = mode
    web.evaluateJavaScript(
      """
      window.tideFullscreen = \(window.styleMask.contains(.fullScreen));
      window.tideWindowMode = '\(mode.rawValue)';
      window.dispatchEvent(new Event('tidenest-window'));
      """)
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    guard !testing else { return }
    syncMode(force: true)
    deliverInbox()
  }
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    station.stop()
    releaseLook(notify: false)
    if !testing && !quitting && process?.isRunning == true { webView.reload() }
  }
  @objc func wake() { syncMode(force: true) }

  func receive(_ event: OfficeEvent) {
    guard !quitting, !testing else { return }
    let focused = NSApp.isActive && window.isKeyWindow
    if !focused { resident.showBadge(true) }
    guard event.shouldPost(enabled: resident.notifications, focused: focused, muted: resident.muted)
    else { return }
    postNotice(event)
  }

  private func postNotice(_ event: OfficeEvent?) {
    resident.center.add(LocalNotice.request(event)) { [weak self] error in
      guard let error else { return }
      if event == nil {
        DispatchQueue.main.async { self?.explain("通知测试失败", error.localizedDescription) }
      } else {
        NSLog("TideNest: notification delivery unavailable")
      }
    }
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification,
    withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    DispatchQueue.main.async { [weak self] in
      guard let self,
        LocalNotice.present(
          id: notification.request.identifier,
          enabled: self.resident.notifications, muted: self.resident.muted,
          focused: self.window.isKeyWindow && NSApp.isActive)
      else {
        done([])
        return
      }
      done([.banner, .list])
    }
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    didReceive response: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void
  ) {
    DispatchQueue.main.async { [weak self] in
      self?.openInbox()
      done()
    }
  }
}

// WKWebView does not always expose the browser Pointer Lock API. Keep
// relative input local to this key window and balance every cursor hide.
extension Host {
  func captureLook() -> Bool {
    guard !testing, NSApp.isActive, let window, window.isKeyWindow, window.isVisible,
          window.attachedSheet == nil else { return false }
    if lookMonitor != nil { return true }
    lookMonitor = NSEvent.addLocalMonitorForEvents(matching: [.mouseMoved, .leftMouseDragged]) {
      [weak self] event in
      guard let self, let window = self.window, window.isKeyWindow, NSApp.isActive else {
        self?.releaseLook()
        return event
      }
      let x = event.deltaX, y = event.deltaY
      if x != 0 || y != 0 {
        self.web.evaluateJavaScript(
          "window.dispatchEvent(new CustomEvent('tidenest-motion',{detail:[\(x),\(y)]}))")
      }
      return nil
    }
    guard lookMonitor != nil else { return false }
    // Keep absolute coordinates stationary. Repeated edge warps can return
    // the whole distance to the center as an opposite camera delta.
    guard CGAssociateMouseAndMouseCursorPosition(0) == .success else {
      if let lookMonitor { NSEvent.removeMonitor(lookMonitor) }
      lookMonitor = nil
      return false
    }
    NSCursor.hide()
    // Anchor clicks on the scene once, before any relative input is handled.
    let rect = window.convertToScreen(web.convert(web.bounds, to: nil))
    if let main = NSScreen.screens.first {
      CGWarpMouseCursorPosition(CGPoint(x: rect.midX, y: main.frame.maxY - rect.midY))
    }
    return true
  }
  func releaseLook(notify: Bool = true) {
    guard let monitor = lookMonitor else { return }
    NSEvent.removeMonitor(monitor)
    lookMonitor = nil
    CGAssociateMouseAndMouseCursorPosition(1)
    NSCursor.unhide()
    if notify { web.evaluateJavaScript("window.dispatchEvent(new Event('tidenest-release'))") }
  }
  func windowDidResignKey(_ notification: Notification) { releaseLook() }
  func applicationWillResignActive(_ notification: Notification) { releaseLook() }
}
