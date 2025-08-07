import Entity from "./entity.js";
import "../crypt.js";
import "../buffer.js";
import "../logger.js";

export default class Character extends Entity {
    constructor(server, id) {
        super(server);
        this.id = id;
        this.id_str = id.toString();

        this.socket = null;
        this.key = null;
        this.iv = null;
        this.loggedIn = false;
        this.expire = 60;
        this.texture_id = 0;
        this.cloth_id = 0;
        this.permission = 0;

        this.on("levelup", () => {
            this.hp = this.maxhp;
            this.sp = this.maxsp;
        });
    }

    getIP() {
        if (this.socket)
            return (this.socket.remoteAddress.startsWith("::ffff:") ? this.socket.remoteAddress.slice(7) : this.socket.remoteAddress) + ":" + this.socket.remotePort;
    }
    sendRaw(contents, log = true) {
        if (this.socket) {
            try {
                this.socket.write(Buffer.concat(contents));
            } catch (e) {
                LoggerApi.error("sendRaw Error!", e.toString());
            }
            if (log) LoggerApi.out(this.getIP(), Buffer.concat(contents));
        }
    }
    sendEncrypt(contents) {
        if (this.socket && this.key && this.iv) {
            var buffer = Array.isArray(contents) ? Buffer.concat(contents) : contents;

            var encryptedData = CryptApi.encrypt(buffer, this.key, this.iv);
            this.sendRaw([Buffer.from([0x02]), BufferApi.intToBuffer(encryptedData.length, 2), encryptedData], false);
            LoggerApi.outEncrypt(this.getIP(), buffer);
        } else {
            throw new Error("Key or IV is not found");
        }
    }

    serialize() {
        return Buffer.concat([
            BufferApi.intToBuffer(this.id, 4),
            BufferApi.intToBuffer(this.hp, 3),
            BufferApi.intToBuffer(this.maxhp, 3),
            BufferApi.intToBuffer(this.sp, 3),
            BufferApi.intToBuffer(this.maxsp, 3),
            BufferApi.intToBuffer(this.level, 2),
            BufferApi.intToBuffer(this.exp, 4),
            BufferApi.intToBuffer(this.maxexp, 4),
            BufferApi.intToBuffer(this.status.str, 1),
            BufferApi.intToBuffer(this.status.agi, 1),
            BufferApi.intToBuffer(this.status.vit, 1),
            BufferApi.intToBuffer(this.status.int, 1),
            BufferApi.intToBuffer(this.status.dex, 1),
            BufferApi.intToBuffer(this.status.luk, 1),
            BufferApi.intToBuffer(this.substatus.atk, 2),
            BufferApi.intToBuffer(this.substatus.def, 2),
            BufferApi.intToBuffer(this.substatus.mspd, 1),
            BufferApi.intToBuffer(this.substatus.aspd, 1),
            BufferApi.intToBuffer(this.texture_id, 4),
            BufferApi.intToBuffer(this.cloth_id, 4),
            BufferApi.intToBuffer(this.permission, 1) // ここ正直4bitとか3bitとかでよくね？
        ]);
    }

    statusCalc(isFullHealed = false) {
        super.statusCalc(isFullHealed);
        this.substatus.atk = Math.floor(this.level / 4 + this.status.str + this.status.dex / 5 + this.status.luk / 3) * 5;
        // this.substatus.def
        this.substatus.mspd = Math.floor(1 + Math.round(this.status.agi / 15));
        // this.substatus.aspd
    }
}