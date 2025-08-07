import BufferApi from "./buffer.js";
import PacketApi from "./packet.js";

const TRUNCATE_CHARACTER_COUNT = 50;
const channelNames = [
  "Ping-pong",
  "ログイン",
  [
      "Ready信号",
      "キャラクターイニシャライズ",
      "ステータス",
      "スポーン/デスポーン",
      "座標",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "エンティティイニシャライズ",
      "不明",
      "不明",
      "不明",
      "エンティティアクション",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "不明",
      "チャット受信",
      "チャット送信",
  ],
  "ログアウト"
];

export default {
    log: function() {
        console.log("\x1b[1m\x1b[38;5;82m[INFO]\x1b[0m", ...arguments);
    },
    overwriteLog: function() {
        console.log("\r\x1b[1m\x1b[38;5;82m[INFO]\x1b[0m", ...arguments);
    },
    warn: function() {
        console.log("\x1b[1m\x1b[38;5;226m[WARN]\x1b[0m", ...arguments);
    },
    overwriteWarn: function() {
        console.log("\r\x1b[1m\x1b[38;5;226m[WARN]\x1b[0m", ...arguments);
    },
    error: function() {
        console.log("\x1b[1m\x1b[38;5;196m[ERROR]\x1b[0m", ...arguments);
    },
    overwriteError: function() {
        console.log("\r\x1b[1m\x1b[38;5;196m[ERROR]\x1b[0m", ...arguments);
    },
    connected: (address) => {
        console.log("\x1b[38;5;240m" + address, ":", "Connection opened.\x1b[0m");
    },
    disconnected: (address) => {
        console.log("\x1b[38;5;240m" + address, ":", "Connection closed.\x1b[0m");
    },
    loggedInAs: (address, character) => {
        console.log("\x1b[38;5;240m" + address, ":", "Logged in as [" + character.name + "].\x1b[0m");
    },
    in: (address, packet) => {
        if (packet.channel === 0)
            return;
        var channel = (packet.payload instanceof PacketApi.EncryptedPayload ? "\x1b[38;5;82m" + channelNames[2][packet.payload.channel] + "\x1b[0m" : channelNames[packet.channel]);
        var payloadData = packet.payload !== null ? BufferApi.truncate(packet.payload.data.toString("hex"), TRUNCATE_CHARACTER_COUNT) : "CANNOT_PARSE_PACKET";
        console.log("\x1b[38;5;240m" + address, "\x1b[38;5;9m>\x1b[0m", "[" + channel + "]", payloadData + "\x1b[0m");
    },
    out: (address, content) => {
        var channel = channelNames[content[0]];
        console.log("\x1b[38;5;240m" + address, "\x1b[38;5;9m<\x1b[0m", "[" + channel + "]", BufferApi.truncate(BufferApi.splice(content, 1).toString("hex"), TRUNCATE_CHARACTER_COUNT) + "\x1b[0m");
    },
    outEncrypt: (address, content, customPacketChannel = null) => {
        if (customPacketChannel) {
            var channel = channelNames[customPacketChannel];
        } else {
            var channel = channelNames[2][content[0]];
        }
        console.log("\x1b[38;5;240m" + address, "\x1b[38;5;9m<\x1b[0m", "[\x1b[38;5;82m" + channel + "\x1b[0m]", BufferApi.truncate(BufferApi.splice(content, 1).toString("hex"), TRUNCATE_CHARACTER_COUNT) + "\x1b[0m");
    }
};