// A cross-platform local tour that never connects to Multica or Azure.
process.env.HOST = "127.0.0.1";
process.env.DEMO = "1";
process.env.ATM_SANDBOX = "0";
process.env.TIDENEST_SPEECH_DISABLED = "1";
await import("../server.mjs");
