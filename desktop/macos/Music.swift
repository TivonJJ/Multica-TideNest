import AppKit
import Carbon
import ImageIO
import MusicKit

// Music's scripting dictionary (com.apple.Music.sdef). Use typed Apple events
// so no script, object specifier, file path or URL comes from the WebView.
private typealias Descriptor = NSAppleEventDescriptor
private func code(_ name: String) -> UInt32 {
  precondition(name.utf8.count == 4)
  return name.utf8.reduce(0) { ($0 << 8) | UInt32($1) }
}

private func property(_ name: String, of parent: Descriptor = .null()) -> Descriptor {
  let record = Descriptor.record()
  record.setDescriptor(Descriptor(typeCode: typeProperty), forKeyword: .init(keyAEDesiredClass))
  record.setDescriptor(Descriptor(enumCode: .init(formPropertyID)), forKeyword: .init(keyAEKeyForm))
  record.setDescriptor(parent, forKeyword: .init(keyAEContainer))
  record.setDescriptor(Descriptor(typeCode: code(name)), forKeyword: .init(keyAEKeyData))
  return record.coerce(toDescriptorType: typeObjectSpecifier)!
}

private struct MusicPlayer {
  let target: Descriptor

  @discardableResult
  func send(
    _ suite: UInt32, _ command: UInt32, _ object: Descriptor? = nil,
    value: Descriptor? = nil
  ) throws -> Descriptor {
    let event = Descriptor(
      eventClass: suite, eventID: command, targetDescriptor: target,
      returnID: .init(kAutoGenerateReturnID), transactionID: .init(kAnyTransactionID))
    if let object { event.setParam(object, forKeyword: .init(keyDirectObject)) }
    if let value { event.setParam(value, forKeyword: .init(keyAEData)) }
    let reply = try event.sendEvent(options: [.waitForReply, .canInteract], timeout: 3)
    if let number = reply.paramDescriptor(forKeyword: .init(keyErrorNumber))?.int32Value,
      number != 0
    {
      throw NSError(domain: NSOSStatusErrorDomain, code: Int(number))
    }
    return reply.paramDescriptor(forKeyword: .init(keyDirectObject)) ?? .null()
  }

  func read(_ name: String, of parent: Descriptor = .null()) throws -> Descriptor {
    try send(kAECoreSuite, kAEGetData, property(name, of: parent))
  }

  func text(_ name: String, of parent: Descriptor = .null()) -> String {
    guard let result = try? read(name, of: parent), result.descriptorType != typeNull,
      !(result.descriptorType == typeType && result.typeCodeValue == code("msng"))
    else { return "" }
    return result.stringValue ?? ""
  }

  // Ask for two columns, not every track in the library. Recheck the name
  // before playing in case the collection changed while the picker was open.
  func playlists(_ index: Int? = nil) throws -> Descriptor {
    let record = Descriptor.record()
    record.setDescriptor(Descriptor(typeCode: code("cPly")), forKeyword: .init(keyAEDesiredClass))
    record.setDescriptor(
      Descriptor(enumCode: .init(formAbsolutePosition)), forKeyword: .init(keyAEKeyForm))
    record.setDescriptor(.null(), forKeyword: .init(keyAEContainer))
    guard
      let all = Descriptor(
        descriptorType: typeAbsoluteOrdinal, data: Descriptor(enumCode: code("all ")).data)
    else { throw URLError(.cannotDecodeContentData) }
    record.setDescriptor(
      index.map { Descriptor(int32: Int32($0)) } ?? all, forKeyword: .init(keyAEKeyData))
    guard let spec = record.coerce(toDescriptorType: typeObjectSpecifier)
    else { throw URLError(.cannotDecodeContentData) }
    return spec
  }

  func library() throws -> [[String: Any]] {
    let names = try read("pnam", of: playlists())
    let kinds = try? read("pSpK", of: playlists())
    return (0..<names.numberOfItems).compactMap { offset in
      let i = offset + 1
      guard let name = names.atIndex(i)?.stringValue, !name.isEmpty,
        kinds?.atIndex(i)?.enumCodeValue != code("kSpF")
      else { return nil }
      return ["index": i, "name": name]
    }
  }

  func setVolume(_ value: Int32) throws {
    try send(kAECoreSuite, kAESetData, property("pVol"), value: Descriptor(int32: value))
  }

  func snapshot() throws -> [String: Any] {
    let state = try read("pPlS").enumCodeValue
    let playing = ["kPSP", "kPSF", "kPSR"].map(code).contains(state)
    guard playing || state == code("kPSS") || state == code("kPSp")
    else { throw URLError(.cannotDecodeContentData) }
    let volume = try read("pVol").int32Value
    var info: [String: Any] = ["playing": playing, "volume": Int(volume)]
    // Stopped players, radio streams and cloud tracks can lack individual fields.
    let track = property("pTrk")
    let duration = (try? read("pDur", of: track).doubleValue) ?? 0
    let stream = text("pStT")
    info["title"] = stream.isEmpty ? text("pnam", of: track) : stream
    info["artist"] = text("pArt", of: track)
    info["album"] = text("pAlb", of: track)
    if duration.isFinite && duration > 0 && stream.isEmpty,
      let position = try? read("pPos").doubleValue, position.isFinite
    {
      info["duration"] = duration
      info["position"] = min(duration, max(0, position))
    }
    return info
  }

  // Requested only on a track change. Return a small, local JPEG, never a
  // library path, original image or network address.
  func artwork() -> String? {
    let record = Descriptor.record()
    record.setDescriptor(Descriptor(typeCode: code("cArt")), forKeyword: .init(keyAEDesiredClass))
    record.setDescriptor(
      Descriptor(enumCode: .init(formAbsolutePosition)), forKeyword: .init(keyAEKeyForm))
    record.setDescriptor(property("pTrk"), forKeyword: .init(keyAEContainer))
    record.setDescriptor(Descriptor(int32: 1), forKeyword: .init(keyAEKeyData))
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 320,
      kCGImageSourceCreateThumbnailWithTransform: true,
    ]
    guard let first = record.coerce(toDescriptorType: typeObjectSpecifier),
      let bytes = try? read("pRaw", of: first).data, bytes.count <= 20_000_000,
      let source = CGImageSourceCreateWithData(bytes as CFData, nil),
      let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
      let jpeg = NSBitmapImageRep(cgImage: image).representation(
        using: .jpeg, properties: [.compressionFactor: 0.85])
    else { return nil }
    return "data:image/jpeg;base64," + jpeg.base64EncodedString()
  }

  func perform(_ command: MusicCommand) throws -> [String: Any] {
    switch command {
    case .connect, .sync: break
    case .library: return ["items": try library()]
    case .playlist(let index, let name):
      let item = try playlists(index)
      guard text("pnam", of: item) == name else { throw URLError(.resourceUnavailable) }
      try send(code("hook"), code("Play"), item)
    case .artwork: return ["artwork": artwork() ?? ""]
    case .play: try send(code("hook"), code("Play"))
    case .pause: try send(code("hook"), code("Paus"))
    case .next: try send(code("hook"), code("Next"))
    case .previous: try send(code("hook"), code("Prev"))
    case .volume(let value):
      try setVolume(value)
    case .seek(let seconds):
      try send(kAECoreSuite, kAESetData, property("pPos"), value: Descriptor(double: seconds))
    case .station(let url):
      try send(code("GURL"), code("GURL"), Descriptor(string: url.absoluteString))
    }
    return try snapshot()
  }
}

enum MusicCommand: Equatable {
  case connect, sync, artwork, play, pause, next, previous, library
  case playlist(Int, String)
  case volume(Int32)
  case seek(Double)
  case station(URL)

  init?(_ body: [String: Any]) {
    let value = body["value"] as? Double
    switch body["action"] as? String {
    case "library": self = .library
    case "playlist":
      guard let index = body["index"] as? Int, (1...Int(Int32.max)).contains(index),
        let name = body["name"] as? String, !name.isEmpty
      else { return nil }
      self = .playlist(index, name)
    case "connect": self = .connect
    case "sync": self = .sync
    case "artwork": self = .artwork
    case "play": self = .play
    case "pause": self = .pause
    case "next": self = .next
    case "previous": self = .previous
    case "volume":
      guard let value, (0...100).contains(value) else { return nil }
      self = .volume(Int32(value.rounded()))
    case "seek":
      guard let value, (0...86400).contains(value) else { return nil }
      self = .seek(value)
    case "station":
      guard let name = body["station"] as? String, let url = StationPlayer.url(name) else {
        return nil
      }
      self = .station(url)
    default: return nil
    }
  }
}

// Owned by MusicBridge.queue. Only restore a volume we actually set.
struct MusicDucking {
  private var saved: (original: Int32, reduced: Int32)?
  var active: Bool { saved != nil }
  mutating func lower(_ current: Int32) -> Int32? {
    guard saved == nil, (2...100).contains(current) else { return nil }
    let reduced = max(1, (current + 2) / 4)
    saved = (current, reduced)
    return reduced
  }
  mutating func display(_ current: Int32) -> Int32 {
    guard let saved else { return current }
    if current == saved.reduced { return saved.original }
    self.saved = nil
    return current
  }
  mutating func restore(_ current: Int32) -> Int32? {
    defer { saved = nil }
    return current == saved?.reduced ? saved?.original : nil
  }
}

final class MusicBridge {
  private var ducking = MusicDucking()
  private let queue = DispatchQueue(label: "TideNest.Music")
  private var app: NSRunningApplication?
  private var generation = 0
  private var personal: [String: URL] = [:]
  private static let picks = [
    "home": "home",
    "one": "station/apple-music-1/ra.978194965",
    "chill": "station/apple-music-chill/ra.1740614260",
    "hits": "station/apple-music-hits/ra.1498155548",
    "coffee": "playlist/咖啡館日常/pl.1e247371e0c647da905b67fee9646840",
    "list": "playlist/the-apple-music-1-list/pl.7e484c6b5169487d9d465a4b8bc68d09",
  ]

  @MainActor private func recommendations(_ token: Int) async -> [String: Any] {
    guard await MusicAuthorization.request() == .authorized, token == generation,
      let response = try? await MusicPersonalRecommendationsRequest().response(),
      token == generation
    else { return ["error": "recommendations"] }
    var items: [[String: String]] = []
    var seen = Set<URL>()
    personal.removeAll()
    func append(_ name: String, _ url: URL?, _ type: String) {
      guard let url, url.scheme == "https", url.host == "music.apple.com",
        seen.insert(url).inserted
      else { return }
      let key = UUID().uuidString
      items.append(["name": name, "key": key, "type": type])
      personal[key] = url
    }
    for section in response.recommendations {
      for s in section.stations { append(s.name, s.url, "station") }
      for p in section.playlists { append(p.name, p.url, "playlist") }
    }
    return ["items": items]
  }
  private static let bundle = "com.apple.Music"
  static var running: NSRunningApplication? {
    NSRunningApplication.runningApplications(withBundleIdentifier: bundle).first
  }

  private func restoreVolume(_ player: MusicPlayer) throws {
    guard ducking.active else { return }
    let current = try player.read("pVol").int32Value
    var next = ducking
    if let original = next.restore(current) { try player.setVolume(original) }
    ducking = next
  }

  func disconnect(wait: Bool = false) {
    let target = app
    let finished = DispatchSemaphore(value: 0)
    queue.async {
      defer { self.ducking = MusicDucking(); finished.signal() }
      guard let target, !target.isTerminated, self.ducking.active else { return }
      try? self.restoreVolume(MusicPlayer(target: Descriptor(processIdentifier: target.processIdentifier)))
    }
    if wait { _ = finished.wait(timeout: .now() + 1.5) }
    personal.removeAll()
    generation += 1
    app = nil
  }

  func handle(_ body: [String: Any], launch: Bool = true, reply: @escaping (Any?, String?) -> Void)
  {
    if body["action"] as? String == "disconnect" {
      disconnect()
      return reply(true, nil)
    }
    if body["action"] as? String == "recommendations", app?.isTerminated == false {
      let token = generation
      Task { @MainActor in reply(await recommendations(token), nil) }
      return
    }
    if body["action"] as? String == "catalog", let key = body["key"] as? String,
      let application = app?.bundleURL, app?.isTerminated == false
    {
      let link: URL?
      if let path = Self.picks[key] {
        link = URL(string: "https://music.apple.com/" + path)
      } else {
        link = personal[key]
      }
      guard let link else { return reply(false, nil) }
      NSWorkspace.shared.open([link], withApplicationAt: application, configuration: .init()) {
        _, error in
        DispatchQueue.main.async { reply(error == nil, nil) }
      }
      return
    }
    if let action = body["action"] as? String, action == "duck" || action == "restore" {
      guard let target = app, !target.isTerminated else { return reply(false, nil) }
      let pid = target.processIdentifier
      queue.async {
        let player = MusicPlayer(target: Descriptor(processIdentifier: pid))
        do {
          if action == "restore" {
            try self.restoreVolume(player)
          } else if !self.ducking.active, try player.read("pPlS").enumCodeValue == code("kPSP") {
            let current = try player.read("pVol").int32Value
            if let reduced = self.ducking.lower(current) { try player.setVolume(reduced) }
          }
          DispatchQueue.main.async { reply(true, nil) }
        } catch {
          DispatchQueue.main.async { reply(false, nil) }
        }
      }
      return
    }
    guard let command = MusicCommand(body) else { return reply(false, nil) }
    if command == .connect { disconnect() }
    let token = generation
    func run(_ target: NSRunningApplication?) {
      guard token == generation, let target, !target.isTerminated else {
        return reply(["error": "closed"], nil)
      }
      let pid = target.processIdentifier
      // Authorization and a slow Music process must not block AppKit or WebKit.
      queue.async {
        let result: [String: Any]
        do {
          let player = MusicPlayer(target: Descriptor(processIdentifier: pid))
          if case .volume = command { self.ducking = MusicDucking() }
          if command == .pause { try? self.restoreVolume(player) }
          var info = try player.perform(command)
          if let volume = info["volume"] as? Int {
            info["volume"] = Int(self.ducking.display(Int32(volume)))
          }
          result = info
        } catch {
          result = [
            "error": (error as NSError).code == errAEEventNotPermitted ? "denied" : "unavailable"
          ]
        }
        DispatchQueue.main.async {
          guard token == self.generation else { return reply(false, nil) }
          if command == .connect && result["error"] == nil { self.app = target }
          reply(result, nil)
        }
      }
    }
    // Only an explicit connection can launch Music. Polling never reopens it.
    guard command == .connect else { return run(app) }
    if let running = Self.running { return run(running) }
    guard launch, let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: Self.bundle)
    else { return reply(["error": "unavailable"], nil) }
    let config = NSWorkspace.OpenConfiguration()
    config.activates = false
    NSWorkspace.shared.openApplication(at: url, configuration: config) { target, _ in
      DispatchQueue.main.async { run(target) }
    }
  }
}
