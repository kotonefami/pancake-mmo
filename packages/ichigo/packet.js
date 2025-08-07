import CryptApi from "./crypt.js";
import BufferApi from "./buffer.js";
import LoggerApi from "./logger.js";

const PREFIX_ENCRYPTED = 0x02;
const PAYLOAD_LENGTH_BYTES = 2;

class Packet {
    constructor(raw, character = null) {
        this.raw = raw;
        this.length = raw.length;
        this.character = character;

        this.channel = this.raw[0];
        this.payload = this.parse(raw, character);
    }

    parse(data, char = null) {
        if (data[0] == PREFIX_ENCRYPTED) {
            if (char == null) {
                throw new Error("Character not defined");
            } else {
                const length = BufferApi.bufferToInt(BufferApi.splice(data, 1, 2));
                try {
                    const payload = CryptApi.decrypt(BufferApi.splice(data, PAYLOAD_LENGTH_BYTES + 1, length), char.key, char.iv);
                    // const payload = BufferApi.splice(data, PAYLOAD_LENGTH_BYTES + 1, length);
                    return new EncryptedPayload(payload);
                } catch (e) {
                    LoggerApi.warn("Cannot parse packet:", BufferApi.splice(data, PAYLOAD_LENGTH_BYTES + 1, length));
                    return null;
                }
            }
        } else {
            // パケット分割は未対応
            return new Payload(BufferApi.splice(data, 1));
        }
    }
}
class Payload {
    constructor(data) {
        this.data = data;
        this.length = data.length;
    }

    getStr(start, count) {
        return BufferApi.bufferToStr(BufferApi.splice(this.data, start, count));
    }
    getInt(start, count = 1) {
        return BufferApi.bufferToInt(BufferApi.splice(this.data, start, count));
    }
}
class EncryptedPayload extends Payload {
    constructor(data) {
        super(BufferApi.splice(data, 1));
        this.channel = data[0];
    }
}

function parse(data, character = null) {
    if (data[0] == PREFIX_ENCRYPTED) {
        var packets = [];
        function _parse(data) {
            const length = BufferApi.bufferToInt(BufferApi.splice(data, 1, 2));
            packets.push(new Packet(BufferApi.splice(data, 0, 3 + length), character));
            if (BufferApi.splice(data, 1 + PAYLOAD_LENGTH_BYTES + length).length > 1) {
                // ch2, ch1が来たときにつながってしまう
                _parse(BufferApi.splice(data, 1 + PAYLOAD_LENGTH_BYTES + length), character);
            }
        }
        _parse(data);
        return packets;
    } else {
        return [new Packet(data, character)];
    }
}

export default {
    Packet: Packet,
    Payload: Payload,
    EncryptedPayload: EncryptedPayload,
    PREFIX_ENCRYPTED: PREFIX_ENCRYPTED,
    parse: parse
};
