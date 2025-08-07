import { readdir } from "fs/promises";
import { WebSocket } from "ws";
import { randomBytes } from "crypto";
import { createPool } from "mysql";
import { createServer } from "net";
import { networkInterfaces } from "os";

import Broadcaster from "./broadcaster.js";

import GameObject from "./entity/object.js";
import DropItem from "./entity/dropitem.js";
import Entity from "./entity/entity.js";
import Character from "./entity/character.js";
import Mob from "./entity/mob.js";

import CryptApi from "./crypt.js";
import BufferApi from "./buffer.js";
import PacketApi from "./packet.js";
import LoggerApi from "./logger.js";

import Map from "./pamf/map.js";
import Vector2 from "./util/vector2.js";

const log = LoggerApi.log;
const overwriteLog = LoggerApi.overwriteLog;
const warn = LoggerApi.warn;
const overwriteWarn = LoggerApi.overwriteWarn;
const error = LoggerApi.error;
const overwriteError = LoggerApi.overwriteError;

export default class Server {
    constructor(config) {
        // 設定オブジェクト。
        this.config = config;

        // SQL プール オブジェクト。
        this.sqlPool = createPool(this.config.sql);

        //////////////////////////////////////////////////

        // サーバーが読み込まれたかどうか。
        this.loaded = false;

        // サーバーが動作中かどうか。
        this.running = false;

        // オブジェクト リスト。
        this.objects = {};

        // Mob データベース。
        this.mobData = {};

        // アイテム データベース。
        this.itemData = {};

        // 読み込まれたマップ データ。
        this.mapData = {};

        //////////////////////////////////////////////////

        // 低レベルサーバー オブジェクト。
        this._server = null;

        // ブロードキャスター オブジェクト。
        this._broadcaster = null;

        // ティックごとに発動する Timeout オブジェクト。
        this._tickEvent = null;

        // Ping の確認タイミングごとに発動する Timeout オブジェクト。
        this._pingEvent = null;

        // SIGINT、SIGTERM を受けてシャットダウンをしている途中かどうか。
        this._closing = false;
    }

    async start() {
        if (!this.running) {
            if (!this.loaded) {
                await this.loadCharData();
                await this.loadItemDB();
                await this.loadMobDB();
                await this.loadMaps();

                this._broadcaster = new Broadcaster(this, this.objects);
                this.loaded = true;
            }

            this._tickEvent = setInterval(() => {
                if (this.running) {
                    this.getEntities().forEach((object, i) => {
                        if (!(object instanceof Character) && object.getNearEntity(this.getCharacters(), this.config.process_range, null, true)) {
                            object.emit("tick", this);
                            log("[" + object.name + "]", "from _tickEvent", "HP:", object.hp, "SP:", object.sp, "Lv:", object.level, "Exp:", object.exp);
                        }
                    });
                }
            }, 1000 / this.config.tps);
            this._pingEvent = setInterval(() => {
                if (this.running) {
                    this.getCharacters().forEach((char, i) => {
                        if (char.loggedIn) {
                            char.expire--;
                            if (char.expire <= 0) {
                                this.remove(char);
                            }
                        }
                    });
                }
            }, 1000);

            this._server = createServer(socket => {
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

                        if (payload === null) continue;

                        LoggerApi.in(address, packet);

                        if (packet.channel === 0x01) {
                            if (!me) {
                                var toHub = new WebSocket("wss://" + this.config.hub);
                                toHub.on("open", () => { toHub.send("d;" + BufferApi.splice(data, 1, 16).toString("hex")); });
                                toHub.on('message', (dataFromHub) => {
                                    try {
                                        var messageFromHub = dataFromHub.toString().split(";");
                                        if (messageFromHub[0] === "z" || messageFromHub[1] === "1") {
                                            socket.write(Buffer.from([0x01, 0x03]));
                                            LoggerApi.out(address, Buffer.from([0x01, 0x03]));
                                            socket.destroy();
                                            return;
                                        }
                                        iv = BufferApi.splice(data, 17, 16);
                                        parseInt(CryptApi.decrypt(BufferApi.splice(data, 33), messageFromHub[3], iv).toString());
                                        key = randomBytes(32);
                                        if (parseInt(messageFromHub[4]) in this.objects) {
                                            // キャラクターがすでにthis.objectsに読み込まれていた場合
                                            me = this.objects[parseInt(messageFromHub[4])];
                                        } else {
                                            // キャラクターが初回参加だった場合（this.loadCharDataでthis.objectsに読み込まれる）
                                            me = new Character(this, parseInt(messageFromHub[4]));
                                            me.x = 128;
                                            me.z = 128;
                                            me.statusCalc(true);
                                        }
                                        if (me.name === null) me.name = messageFromHub[2];
                                        me.permission = parseInt(messageFromHub[5]);
                                        if (!me.loggedIn) {
                                            me.socket = socket;
                                            me.key = key;
                                            me.iv = iv;
                                            me.sendRaw([Buffer.from([0x01, 0x00]), CryptApi.encrypt(key, messageFromHub[3], me.iv)], false);
                                            LoggerApi.outEncrypt(address, key, 0x01);
                                            LoggerApi.loggedInAs(address, me);
                                        } else {
                                            socket.write(Buffer.from([0x01, 0x01]));
                                            LoggerApi.out(address, Buffer.from([0x01, 0x01]));
                                            socket.destroy();
                                        }
                                    } catch (e) {
                                        error(e);
                                        socket.write(Buffer.from([0x01, 0x02]));
                                        LoggerApi.out(address, Buffer.from([0x01, 0x02]));
                                        socket.destroy();
                                    }
                                    toHub.close();
                                });
                                toHub.on('error', (e) => {
                                    error(e);
                                    socket.write(Buffer.from([0x01, 0x02]));
                                    LoggerApi.out(address, Buffer.from([0x01, 0x02]));
                                    socket.destroy();
                                });
                            }
                        } else if (packet.channel === 0x02) {
                            if (me) {
                                if (payload.channel == 0x00) {
                                    // Ready信号
                                    this.add(me, false);

                                    var charBuf = [
                                        Buffer.from([0x01, 0x00]),
                                        BufferApi.intToBuffer(me.id, 3),
                                        BufferApi.intToBuffer(me.map, 2),
                                        Buffer.from([0x00])
                                    ];
                                    for (var character of this.getCharacters()) {
                                        if (character == me || character.isSameMap(me)) {
                                            var buf = Buffer.concat([BufferApi.strToBuffer(character.name, 32), BufferApi.intToBuffer(character.x, 2), BufferApi.intToBuffer(character.z, 2), character.serialize()]);
                                            charBuf[3] = Buffer.from([buf.length]);
                                            charBuf.push(buf);
                                        }
                                    }
                                    me.sendEncrypt(charBuf);

                                    // TODO: Mobイニシャライズとどろっぷあいてむ　イニシャライズ
                                    // TODO: マップ移動、もうキャライニシャライズとかから最初からやり直せば？
                                    // TODO: 今まで別マップのもログインしたイベントとかしてたけど、それ無駄だからもうイニシャライズからやりなおす。
                                    // TODO: イニシャライズからやり直すのはまたなんかあれだしPCliを見て調整

                                    // TODO: これは必要？
                                    // TODO: まあステータスも一応送っておいたほうがいいかな
                                    // TODO: クライアント側で参加したときにステータスの反映処理が入っているか確認。
                                    // this._broadcaster.status(me);
                                    me.sendEncrypt([Buffer.from([0x00])]);
                                } else if (payload.channel == 0x04) {
                                    // 移動送信
                                    var x = payload.getInt(0, 2);
                                    var z = payload.getInt(2, 2);

                                    var mePos = new Vector2(me.x + 0.5, me.z + 0.5);
                                    var goalPos = new Vector2(x + 0.5, z + 0.5);
                                    var rotUnit = goalPos.clone().sub(mePos).normalize();

                                    // どこに移動したか処理をする
                                    while (true) {
                                        var nextPos = mePos.clone().add(rotUnit);
                                        var flooredNextPos = nextPos.clone().floor();

                                        // マップ外に出ていたら、その時点での座標で処理を終了する
                                        if (nextPos.x < 0 || nextPos.x > 255 || nextPos.z < 0 || nextPos.z > 255) break;
                                        // 要求された場所とほぼ同じ座標なら、たどり着いたものとする
                                        if (mePos.distanceTo(goalPos) < 0.5) break;
                                        // 次チェックしようとしている場所が侵入禁止エリアなら、その時点での座標で処理を終了する
                                        if (!this.mapData[me.map].entryData[flooredNextPos.y][flooredNextPos.x]) break;
                                        // 次チェックしようとしている場所にほかのプレイヤーがいるなら、その時点での座標で処理を終了する
                                        // TODO: キャラクターじゃなくてエンティティでチェック
                                        if (this.getCharacters().some(character => character.isSameMap(me) && character.x === flooredNextPos.x && character.z === flooredNextPos.y)) break;

                                        mePos.add(rotUnit);
                                    }
                                    mePos.floor();

                                    me.move(mePos.x, mePos.y);
                                }
                            }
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

            process.on("SIGINT", () => {
                this.close();
            });
            process.on("SIGTERM", () => {
                this.close();
            });

            log("Started server on " + networkInterfaces()['eth0'][0].address + ":" + this.config.port + " !");
            this.running = true;
        }
    }
    async close() {
        if (!this._closing) {
            overwriteLog("Shutting down...");
            this._closing = true;
            clearInterval(this._tickEvent);
            for (var character of this.getCharacters()) {
                character.sendRaw([Buffer.from([0x03])]);
            }
            this.sqlPool.end();
            log("Closing server...");
            this._server.close(() => {
                log("Finished.");
                process.exit();
            });
        } else {
            overwriteWarn("Terminated.");
            process.exit(1);
        }
    }

    getObjectByClass(value) {
        return Object.values(this.objects).filter(e => e instanceof value);
    }
    getDropItems() {
        return this.getObjectByClass(DropItem);
    }
    getEntities() {
        return this.getObjectByClass(Entity);
    }
    getMobs() {
        return this.getObjectByClass(Mob);
    }
    getCharacters(includeOffline = false) {
        if (includeOffline) {
            return this.getObjectByClass(Character);
        } else {
            return this.getObjectByClass(Character).filter(c => c.loggedIn);
        }
    }

    add(object, statusBroadcast = true) {
        if (!(object instanceof GameObject)) throw new Error("Unsupported type: " + object.constructor.name);

        var objects = this.objects;
        var signalOnly = false;

        if (object instanceof Character && object.loggedIn || !(object instanceof Character) && Object.values(objects).includes(object)) {
            signalOnly = true;
        }

        function getEmptyId(min, max) {
            var searchedCount = 0;
            while (true) {
                searchedCount++;
                var rand = Math.floor(Math.random() * (max - min + 1) + min);
                if (!(rand in objects)) {
                    return rand;
                } else {
                    if (searchedCount > 1000000) {
                        throw new Error("Search count is reached maximum");
                    }
                }
            }
        }

        object.server = this;

        if (!signalOnly) {
            if (object instanceof Character) {
                var id = object.id;
                object.loggedIn = true;
            } else {
                var id = getEmptyId(16777215, 4294967295);
            }

            this.objects[id] = object;
            this.objects[id].id = id;
        }

        this._broadcaster.add(object);

        if (object instanceof Entity) {
            object.on("move", () => {
                this._broadcaster.entityMove(object);
            });
            // object.on("move", () => { refresh status event
            //     this._broadcaster.status(object);
            // });
            // TODO : なぜか届かない時があるらしい。
            // TODO : これだと本人には届くけどほかの人には届かなくない？
            // TODO : キャスターでシリアライズしてるからそれで届いてる
            // TODO: てかこれいる？
            // if (statusBroadcast) this._broadcaster.status(object);
        }
        return object;
    }
    remove(object) {
        if (object instanceof Character) {
            if (object.loggedIn && object.socket && !object.socket.destroyed && object.key && object.iv) {
                object.sendRaw([Buffer.from([0x03])]);
                object.socket.destroy();
            }
            object.loggedIn = false;
            object.socket = null;
            object.key = null;
            object.iv = null;
        } else {
            delete this.objects[object.id];
        }
        object.server = null;
        this._broadcaster.remove(object);
    }
    changeMap(object, map, x, z, direction) {
        this._broadcaster.remove(object);

        object.map = map;
        object.x = x;
        object.z = z;

        // TODO: クライアントはReady信号を送る
        // TODO: Ready送ってるからthis.addしなくていい

        // this._broadcaster.add(object);
        // this._broadcaster.status(object);
    }

    async loadCharData() {
        return new Promise((resolve, reject) => {
            log("Loading character datas...");
            this.sqlPool.query('select * from characters', (error, results) => {
                if (error) {
                    reject(error);
                } else {
                    for (var i = 0; i < results.length; i++) {
                        var char = new Character(this, parseInt(results[i].id));
                        char.name = results[i].name;
                        char.hp = results[i].hp;
                        char.sp = results[i].sp;
                        char.level = results[i].level;
                        char.exp = results[i].exp;
                        char.status.str = results[i].s_str;
                        char.status.agi = results[i].s_agi;
                        char.status.vit = results[i].s_vit;
                        char.status.int = results[i].s_int;
                        char.status.dex = results[i].s_dex;
                        char.status.luk = results[i].s_luk;
                        char.texture_id = results[i].texture_id;
                        char.cloth_id = results[i].cloth_id;
                        char.map = results[i].map;
                        char.x = results[i].x;
                        char.z = results[i].z;
                        char.statusCalc();
                        this.objects[results[i].id.toString()] = char;
                    }
                    resolve();
                }
            });
        });
    }
    async loadMobDB() {
        return new Promise((resolve, reject) => {
            log("Loading mob datas...");
            this.sqlPool.query('select * from mobs', (error, results) => {
                if (error) {
                    reject(error);
                } else {
                    for (var i = 0; i < results.length; i++) {
                        var drop_items = [];
                        for (var s = 0; s < 10; s++) {
                            if (results[i]["drop" + s + "_item_id"] != null && results[i]["drop" + s + "_amount"] > 0 && results[i]["drop" + s + "_rate"] > 0) {
                                drop_items.push({
                                    id: results[i]["drop" + s + "_item_id"],
                                    amount: results[i]["drop" + s + "_amount"],
                                    rate: results[i]["drop" + s + "_rate"]
                                });
                            } else {
                                break;
                            }
                        }
                        this.mobData[results[i].id.toString()] = {
                            name: results[i].name,
                            level: results[i].level,
                            ai_id: results[i].ai_id,
                            element: results[i].element,
                            type: results[i].type,
                            atk: results[i].atk,
                            def: results[i].def,
                            skill_id: results[i].skill_id,
                            mspd: results[i].mspd,
                            aspd: results[i].aspd,
                            drop_items: drop_items
                        }
                    }
                    resolve();
                }
            });
        });
    }
    async loadItemDB() {
        return new Promise((resolve, reject) => {
            log("Loading item datas...");
            this.sqlPool.query('select * from items', (error, results) => {
                if (error) {
                    reject(error);
                } else {
                    for (var i = 0; i < results.length; i++) {
                        this.itemData[results[i].id.toString()] = {
                            name: results[i].name,
                            description: results[i].description,
                            weight: results[i].weight,
                            sell_price: results[i].sell_price,
                            buy_price: results[i].buy_price,
                            type: results[i].type,
                            require_level: results[i].require_level,
                            use: {
                                recovery: {
                                    hp: results[i].hp_re,
                                    sp: results[i].sp_re
                                }
                            },
                            equip: {
                                slots: (results[i].slot ? results[i].slot.split(",") : []),
                                status: {
                                    str: results[i].str_up,
                                    agi: results[i].agi_up,
                                    vit: results[i].vit_up,
                                    int: results[i].int_up,
                                    dex: results[i].dex_up,
                                    luk: results[i].luk_up
                                }
                            }
                        };
                    }
                    resolve();
                }
            });
        });
    }
    async loadMaps() {
        log("Loading map datas...");
        const files = await readdir("./maps/");
        for (const file of files) {
            var map = new Map();
            try {
                await map.loadFromFile("./maps/" + file);
                this.mapData[map.id] = map;
            } catch (e) {
                continue;
            }
        }
    }
}