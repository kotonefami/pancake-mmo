class TCPServer {
    constructor() {

    }

    createServer()
}
module.exports = TCPServer;

this._server = require('net').createServer((socket) => {
    const address = (socket.remoteAddress.startsWith("::ffff:") ? socket.remoteAddress.slice(7) : socket.remoteAddress) + ":" + socket.remotePort;
    var me = null;
    var key = null;
    var iv = null;
    LoggerApi.connected(address);

    socket.on("data", data => {
        if (me) me.expire = this.config.destroy_duration;
        try {
            var packets = PacketApi.parse(data, me);
        } catch (e) {
            error(e);
        }

        for (var i = 0; i < packets.length; i++) {
            var packet = packets[i];
            var payload = packet.payload;

            LoggerApi.in(address, packet);

            switch (packet.channel) {
                case 0x00:
                    break;
                case 0x01:
                    if (!me) {
                        var toHub = new WebSocket("wss://" + this.config.hub);
                        toHub.on("open", () => { toHub.send("d;" + BufferApi.splice(data, 1, 16).toString("hex")); });
                        toHub.on('message', (dataFromHub) => {
                            var messageFromHub = dataFromHub.toString().split(";");
                            if (messageFromHub[1] == "0") {
                                iv = BufferApi.splice(data, 17, 16);
                                // 数字じゃなくて文字列が来たときにしぬ、間違った鍵や暗号文でも死ぬ
                                parseInt(CryptApi.decrypt(Buffer.from(BufferApi.splice(data, 33)), messageFromHub[3], iv).toString());
                                key = crypto.randomBytes(32);
                                var charaValues = Object.values(this.objects);
                                for (var i = 0; i < charaValues.length; i++) {
                                    if (charaValues[i].id == parseInt(messageFromHub[4])) {
                                        me = charaValues[i];
                                        break;
                                    }
                                }
                                if (me == null) {
                                    me = new Character(this, parseInt(messageFromHub[4]));
                                    me.statusCalc(true);
                                }
                                me.name = messageFromHub[2];
                                if (!me.loggedIn) {
                                    me.socket = socket;
                                    me.key = key;
                                    me.iv = iv;
                                    me.sendRaw([Buffer.from([0x01]), CryptApi.encrypt(key, messageFromHub[3], me.iv)], false);
                                    LoggerApi.outEncrypt(address, key, 0x01);
                                    LoggerApi.loggedInAs(address, me);
                                } else {
                                    socket.write(Buffer.from([0x01, 0x01]));
                                    LoggerApi.out(address, Buffer.from([0x01, 0x01]));
                                    socket.destroy();
                                }
                            } else {
                                socket.write(Buffer.from([0x01, 0x00]));
                                LoggerApi.out(address, Buffer.from([0x01, 0x00]));
                                socket.destroy();
                            }
                            toHub.close();
                        });
                        toHub.on('error', (err) => {
                            error(err.toString());
                            socket.write(Buffer.from([0x01, 0x00]));
                            LoggerApi.out(address, Buffer.from([0x01, 0x00]));
                            socket.destroy();
                        });
                    }
                    break;
                case 0x02:
                    if (me) {
                        if (payload.channel == 0x00) {
                            this.add(me, false);
                            var charBuf = [
                                Buffer.from([0x01, 0x00]),
                                BufferApi.intToBuffer(me.id, 3),
                                BufferApi.intToBuffer(me.map, 2),
                                Buffer.from([0x00])
                            ];
                            this.getCharacters().forEach(character => {
                                if (character == me || character.isSameMap(me)) {
                                    var buf = Buffer.concat([BufferApi.strToBuffer(character.name, 32), BufferApi.intToBuffer(character.x, 2), BufferApi.intToBuffer(character.z, 2), character.serialize()]);
                                    charBuf[3] = Buffer.from([buf.length]);
                                    charBuf.push(buf);
                                }
                            });
                            me.sendEncrypt(charBuf);
                            this._broadcaster.status(me);
                        } else if (payload.channel == 0x04) {
                            if (payload.data[0] == 0x00) {
                                me.move(payload.getInt(0, 2), payload.getInt(2, 2));
                            } else if (payload.data[0] == 0x01) {
                                me.moveEnd();
                            }
                        } else {
                            socket.write(Buffer.concat([Buffer.from("z"), Buffer.from([1])]));
                            socket.destroy();
                        }
                    }
                    break;
            }
        }
    });
    socket.on("error", e => {
        error(address, e);
    });
    socket.on("close", () => {
        LoggerApi.disconnected(address);
        if (me) {
            this.remove(me);
        }
    });
});
this._server.listen(this.config.port);
