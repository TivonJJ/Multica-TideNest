import AVFoundation
import Foundation

enum Sounds {
  static let signals: [String: (Double, Double)] = [
    "start": (640, 0.055), "blocked": (340, 0.18),
    "failure": (165, 0.27), "success": (800, 0.095),
  ]
  static func clip(_ name: String, under root: URL) -> URL? {
    guard name.count < 96,
      name.range(of: #"\A(azure|reactions)/[a-zA-Z0-9-]+\.mp3\z"#, options: .regularExpression)
        != nil
    else { return nil }
    return root.appendingPathComponent(name)
  }

  // Keep the four short notification envelopes in sync with public/radio.js.
  static func chime(_ key: String) -> Data? {
    guard let (hz, duration) = signals[key] else { return nil }
    let rate = 44100
    let repeatAt = key == "success" ? 0.15 : 0
    let count = Int((duration + repeatAt) * Double(rate))
    var wav = Data()
    func word<T: FixedWidthInteger>(_ x: T) {
      var value = x.littleEndian
      withUnsafeBytes(of: &value) { wav.append(contentsOf: $0) }
    }
    wav.append(contentsOf: "RIFF".utf8)
    word(UInt32(36 + count * 2))
    wav.append(contentsOf: "WAVEfmt ".utf8)
    word(UInt32(16))
    word(UInt16(1))
    word(UInt16(1))
    word(UInt32(rate))
    word(UInt32(rate * 2))
    word(UInt16(2))
    word(UInt16(16))
    wav.append(contentsOf: "data".utf8)
    word(UInt32(count * 2))
    for i in 0..<count {
      let time = Double(i) / Double(rate)
      let t = time >= repeatAt ? time - repeatAt : time
      let envelope = t < 0.008 ? t / 0.008 : exp(-7.25 * (t - 0.008) / (duration - 0.008))
      word(Int16(t < duration ? 4587 * sin(2 * .pi * hz * t) * envelope : 0))
    }
    return wav
  }
}

final class Audio: NSObject, AVAudioPlayerDelegate, AVSpeechSynthesizerDelegate {
  private var sound, clip: AVAudioPlayer?
  private let speech = AVSpeechSynthesizer()
  private var line: AVSpeechUtterance?
  private var active: Int?
  var didEnd: ((Int) -> Void)?
  let root: URL
  init(root: URL) {
    self.root = root
    super.init()
    speech.delegate = self
  }
  func stop() {
    active = nil
    clip?.stop()
    clip = nil
    if line != nil {
      line = nil
      speech.stopSpeaking(at: .immediate)
    }
  }
  func reset(notify: Bool = false) {
    let previous = active
    stop()
    if notify, let previous { didEnd?(previous) }
    sound?.stop()
    sound = nil
  }
  private func complete() {
    guard let id = active else { return }
    active = nil
    clip = nil
    line = nil
    didEnd?(id)
  }
  func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    if player === clip { complete() }
  }
  func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
    if player === clip { complete() }
  }
  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance)
  {
    if utterance === line { complete() }
  }
  func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance)
  {
    if utterance === line { complete() }
  }
  func handle(_ data: [String: Any]) -> Bool {
    func amount(_ key: String, _ fallback: Float, _ range: ClosedRange<Float>) -> Float {
      guard let v = (data[key] as? NSNumber)?.floatValue, v.isFinite else { return fallback }
      return min(range.upperBound, max(range.lowerBound, v))
    }
    let level = amount("level", 0, 0...1)
    guard let action = data["action"] as? String else { return false }
    if action == "silence" {
      sound?.stop()
      sound = nil
      return true
    }
    if action == "chime" {
      guard let kind = data["kind"] as? String, let bytes = Sounds.chime(kind),
        let player = try? AVAudioPlayer(data: bytes)
      else { return false }
      sound?.stop()
      player.volume = level
      sound = player
      return player.play()
    }
    guard let id = data["id"] as? Int, id > 0 else { return false }
    if action == "stop" {
      if active == id { stop() }
      return true
    }
    if action == "volume" {
      if active == id {
        if level == 0 { stop() } else { clip?.volume = level }
      }
      return true
    }
    guard action == "voice", level > 0 else { return false }
    let rate = amount("rate", 1, 0.65...1.45)
    if data["file"] != nil || data["mp3"] != nil {
      let player: AVAudioPlayer
      if let file = data["file"] as? String, let url = Sounds.clip(file, under: root),
        let packaged = try? AVAudioPlayer(contentsOf: url) {
        player = packaged
      } else if let encoded = data["mp3"] as? String, encoded.utf8.count <= 3_000_000,
        let bytes = Data(base64Encoded: encoded),
        let live = try? AVAudioPlayer(data: bytes, fileTypeHint: AVFileType.mp3.rawValue) {
        player = live
      } else { return false }
      stop()
      active = id
      clip = player
      player.enableRate = true
      player.volume = level
      player.rate = rate
      player.delegate = self
      if player.play() { return true }
      stop()
      return false
    }
    guard let text = data["text"] as? String, !text.isEmpty, text.utf8.count <= 1000,
      let lang = data["lang"] as? String, ["zh-CN", "en-US"].contains(lang)
    else { return false }
    let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == lang }
    let gender: AVSpeechSynthesisVoiceGender = data["gender"] as? String == "male" ? .male : .female
    let hint = data["hint"] as? String ?? ""
    guard
      let voice = voices.first(where: { !hint.isEmpty && $0.name.hasPrefix(hint) }) ?? voices.first(
        where: { $0.gender == gender }) ?? AVSpeechSynthesisVoice(language: lang)
    else { return false }
    stop()
    let u = AVSpeechUtterance(string: text)
    active = id
    line = u
    u.voice = voice
    u.rate = AVSpeechUtteranceDefaultSpeechRate * rate
    u.volume = level
    u.pitchMultiplier = amount("pitch", 1, 0.6...1.6)
    speech.speak(u)
    return true
  }
}

// Live MP3 playback is independent of alert and speech muting. A station
// identifier is the only source the WebView can supply.
final class StationPlayer {
  static func url(_ name: String) -> URL? {
    guard ["piano", "global"].contains(name) else { return nil }
    return URL(string: "https://radio.oldforge.tech/listen/\(name)/radio.mp3")
  }

  private var player: AVPlayer?
  private var observation: NSKeyValueObservation?
  private var failure: NSKeyValueObservation?
  private var current: Int?
  var changed: ((Int, String) -> Void)?

  func stop() {
    current = nil
    observation = nil
    failure = nil
    player?.pause()
    player?.replaceCurrentItem(with: nil)
    player = nil
  }

  func handle(_ body: [String: Any]) -> Bool {
    guard let id = body["id"] as? Int, id > 0, let action = body["action"] as? String else { return false }
    if action == "stop" {
      if current == id { stop() }
      return true
    }
    guard let level = body["level"] as? NSNumber, (0...1).contains(level.doubleValue) else { return false }
    if action == "volume" {
      if current == id { player?.volume = level.floatValue }
      return true
    }
    guard action == "play", let name = body["station"] as? String,
      let url = Self.url(name)
    else { return false }
    stop()
    current = id
    let item = AVPlayerItem(url: url)
    let stream = AVPlayer(playerItem: item)
    player = stream
    stream.volume = level.floatValue
    failure = item.observe(\.status, options: [.initial, .new]) { [weak self] item, _ in
      guard item.status == .failed else { return }
      DispatchQueue.main.async {
        if self?.player?.currentItem === item { self?.changed?(id, "failed") }
      }
    }
    observation = stream.observe(\.timeControlStatus, options: [.new]) { [weak self] stream, _ in
      DispatchQueue.main.async {
        guard self?.player === stream else { return }
        self?.changed?(id, stream.timeControlStatus == .playing ? "playing" : "waiting")
      }
    }
    stream.play()
    return true
  }
}
