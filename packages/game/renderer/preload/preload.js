const electron = require("electron");
const net = require("net");
const crypto = require("crypto");

const CryptApi = require("./crypt.js");
const PacketApi = require("./packet.js");
const BufferApi = require("./buffer.js");
const LoaderApi = require("./loader.js");
const Map = require("./pamf/map.js");

var Game = {
    server: {
        ip: null,
        port: null
    },
    socket: null,
    key: null,
    iv: null,
    events: {}
};
var MapEditor = {
    editingMap: new Map(),
    onMenuEvents: [],
    onObjectMenuEvents: [],
    fileCache: {}
}

electron.ipcRenderer.on("menu", (event, message) => {
    MapEditor.onMenuEvents.forEach(func => func(message));
});
electron.ipcRenderer.on("openObjectMenu", (event, message) => {
    MapEditor.onObjectMenuEvents.forEach(func => func(message));
});

electron.contextBridge.exposeInMainWorld("preload", {
    hub: {
        register: async function(id, password) {
            return new Promise((resolve, reject) => {
                if (!(id && password)) errorReject({string: "window.error.message.invalidCredentials", error: null, retryable: true}, [reject]);

                var token = "";
                var user_key = "";
                var connection = new WebSocket("wss://" + electron.ipcRenderer.sendSync("getHubServer"));
                connection.onopen = function(event) {
                    connection.send("b;" + id + ";" + password);
                };
                connection.onmessage = function(event) {
                    var message = event.data.split(";");
                    if (message[0] == "a") {
                        var servers = [];
                        for (var i = 0; i < message.length; i++) {
                            if (i != 0) {
                                var _server = message[i].split(",");
                                servers.push({
                                    name: _server[0],
                                    address: _server[1].split(":")[0],
                                    port: _server[1].split(":")[1]
                                });
                            }
                        }
                        connection.close();
                        resolve({servers: servers, token: token, user_key: user_key});
                    } else if (message[0] == "b") {
                        if (message[1] == "0") {
                            connection.send("a");
                            token = message[2];
                            user_key = message[3];
                        } else if (message[1] == "1") {
                            connection.close();
                            errorReject({string: "window.error.message.alreadyRegisteredId", error: null, retryable: true}, [reject]);
                        } else {
                            connection.close();
                            errorReject({string: "window.error.message.cannotRegisterId", error: null, retryable: true}, [reject]);
                        }
                    } else if (message[0] == "z") {
                        if (message[1] == "0") {
                            connection.close();
                            errorReject({string: "window.error.message.protocol", error: null, retryable: false}, [reject]);
                        } else {
                            connection.close();
                            errorReject({string: "window.error.message.general", error: message[1], retryable: true}, [reject]);
                        }
                    } else {
                        connection.close();
                        errorReject({string: "window.error.message.protocol", error: null, retryable: false}, [reject]);
                    }
                };
                connection.onclose = function(event) {
                    if (!event.wasClean) {
                        errorReject({string: "window.error.message.disconnectedServer", error: null, retryable: true}, [reject]);
                    }
                };
            });
        },
        login: async function(id, password) {
            return new Promise((resolve, reject) => {
                if (!(id && password)) errorReject({string: "window.error.message.invalidCredentials", error: null, retryable: true}, [reject]);
                var token = "";
                var user_key = "";
                var connection = new WebSocket("wss://" + electron.ipcRenderer.sendSync("getHubServer"));
                connection.onopen = function(event) {
                    connection.send("c;" + id + ";" + password);
                };
                connection.onmessage = function(event) {
                    var message = event.data.split(";");
                    if (message[0] == "a") {
                        var servers = [];
                        for (var i = 0; i < message.length; i++) {
                            if (i != 0) {
                                var _server = message[i].split(",");
                                servers.push({
                                    name: _server[0],
                                    address: _server[1].split(":")[0],
                                    port: _server[1].split(":")[1]
                                });
                            }
                        }
                        connection.close();
                        resolve({servers: servers, token: token, user_key: user_key});
                    } else if (message[0] == "c") {
                        if (message[1] == "0") {
                            connection.send("a");
                            token = message[2];
                            user_key = message[3];
                        } else {
                            connection.close();
                            errorReject({string: "window.error.message.invalidCredentials", error: null, retryable: true}, [reject]);
                        }
                    } else if (message[0] == "z") {
                        if (message[1] == "0") {
                            connection.close();
                            errorReject({string: "window.error.message.protocol", error: null, retryable: false}, [reject]);
                        } else {
                            connection.close();
                            errorReject({string: "window.error.message.general", error: message[1], retryable: false}, [reject]);
                        }
                    } else {
                        connection.close();
                        errorReject({string: "window.error.message.protocol", error: null, retryable: false}, [reject]);
                    }
                };
                connection.onclose = function(event) {
                    if (!event.wasClean) {
                        errorReject({string: "window.error.message.disconnectedServer", error: null, retryable: true}, [reject]);
                    }
                };
            });
        }
    },
    game: {
        on: function(event, func) {
            Game.events[event] = func;
        },
        login: async function(server, token, user_key) {
            return new Promise((loginResolve_, loginReject_) => {
                Game.server.ip = server.address;
                Game.server.port = server.port;

                Game.iv = crypto.randomBytes(16);

                Game.socket = net.connect(server.port, server.address);
                Game.socket.setTimeout(3000);

                var gameResolve = null;
                var gameReject = null;
                var loginResolve = loginResolve_;
                var loginReject = loginReject_;

                Game.socket.on("connect", () => {
                    console.debug("Established connection.");
                });
                Game.socket.on("ready", () => {
                    var randomVal = Math.floor(Math.random() * 10000).toString();
                    send(Buffer.concat([Buffer.from([0x01]), Buffer.from(token, "hex"), Game.iv, CryptApi.encrypt(randomVal, user_key, Game.iv)]));
                });
                Game.socket.on("data", data => {
                    var packets = PacketApi.parse(data, {key: Game.key, iv: Game.iv});

                    for (var i = 0; i < packets.length; i++) {
                        var packet = packets[i];
                        // if (i === 1) console.warn(packet);

                        var payload = packet.payload;
                        if (packet.channel === 0x01) {
                            if (payload.data[0] === 0x00) {
                                Game.key = CryptApi.decrypt(payload.data.slice(1, 49), user_key, Game.iv);
                                loginResolve({
                                    ready: function() {
                                        console.debug("Started session.");
                                        sendEncrypt(Buffer.from([0x00]));
                                        setInterval(() => {
                                            send(Buffer.from([0x00]));
                                        }, 20000);
                                    },
                                    play: async function() {
                                        return new Promise((gameResolve_, gameReject_) => {
                                            gameResolve = gameResolve_;
                                            gameReject = gameReject_;
                                            loginResolve = null;
                                            loginReject = null;
                                        });
                                    },
                                    send: {
                                        characterMove: function(x, z) {
                                            sendEncrypt(Buffer.concat([
                                                Buffer.from([0x04]),
                                                BufferApi.intToBuffer(x, 2),
                                                BufferApi.intToBuffer(z, 2)
                                            ]), Game.key, Game.iv);
                                        }
                                    }
                                });
                            } else if (payload.data[0] === 0x01) {
                                errorReject({string: "window.error.message.alreadyLoggedIn", error: null, retryable: true}, [loginReject, gameReject]);
                            } else if (payload.data[0] === 0x02) {
                                errorReject({string: "window.error.message.serverError", error: null, retryable: true}, [loginReject, gameReject]);
                            } else if (payload.data[0] === 0x03) {
                                errorReject({string: "window.error.message.expiredToken", error: null, retryable: true}, [loginReject, gameReject]);
                            } else {
                                errorReject({string: "window.error.message.unknown", error: payload.data[0], retryable: true}, [loginReject, gameReject]);
                            }
                        } else if (packet.channel === 0x02) {
                            if (payload.channel === 0x01) {
                                if (payload.data[0] == 0x00) {
                                    if (Game.events.characterInitialized) {
                                        var fieldCharacters = [];
                                        var meId = payload.getInt(1, 3);
                                        var mapId = payload.getInt(4, 2);
                                        var me = {};
                                        var blockSize = payload.getInt(6);
                                        var splicedMessage = BufferApi.splice(payload.data, 7);
                                        for (var i = 0; i < Math.floor(splicedMessage.length / blockSize); i++) {
                                            var raw = BufferApi.splice(splicedMessage, i * blockSize, blockSize);
                                            var char = deserializeCharacter(BufferApi.splice(raw, 36));
                                            char.name = BufferApi.bufferToStr(BufferApi.splice(raw, 0, 32));
                                            char.x = BufferApi.bufferToInt(BufferApi.splice(raw, 32, 2));
                                            char.z = BufferApi.bufferToInt(BufferApi.splice(raw, 34, 2));
                                            if (char.id == meId) {
                                                me = char;
                                            } else {
                                                fieldCharacters.push(char);
                                            }
                                        }
                                        var returnValue = {map: mapId, characters: {me: me, other: fieldCharacters}};
                                        console.debug("Initialized Character:", returnValue);
                                        Game.events.characterInitialized(returnValue);
                                    }
                                } else if (payload.data[0] == 0x01) {
                                    if (Game.events.mobInitialized) {
                                        var fieldMobs = [];
                                        var blockSize = payload.getInt(1);
                                        var splicedMessage = BufferApi.splice(payload.data, 2);
                                        for (var i = 0; i < Math.floor(splicedMessage.length / blockSize); i++) {
                                            var raw = BufferApi.splice(splicedMessage, i * blockSize, blockSize);
                                            var mob = deserializeMob(BufferApi.splice(raw, 4));
                                            mob.x = BufferApi.bufferToInt(BufferApi.splice(raw, 0, 2));
                                            mob.z = BufferApi.bufferToInt(BufferApi.splice(raw, 2, 2));
                                            fieldMobs.push(mob);
                                        }
                                        console.debug("Initialized Mob:", fieldMobs);
                                        Game.events.mobInitialized(fieldMobs);
                                    }
                                } else if (payload.data[0] == 0x02) {
                                    if (Game.events.dropitemInitialized) {
                                        var fieldDropitems = [];
                                        var blockSize = payload.getInt(1);
                                        var splicedMessage = BufferApi.splice(payload.data, 2);
                                        for (var i = 0; i < Math.floor(splicedMessage.length / blockSize); i++) {
                                            var raw = BufferApi.splice(splicedMessage, i * blockSize, blockSize);
                                            var dropitem = deserializeDropitem(BufferApi.splice(raw, 4));
                                            dropitem.x = BufferApi.bufferToInt(BufferApi.splice(raw, 0, 2));
                                            dropitem.z = BufferApi.bufferToInt(BufferApi.splice(raw, 2, 2));
                                            fieldDropitems.push(dropitem);
                                        }
                                        console.debug("Initialized DropItem:", fieldMobs);
                                        Game.events.dropitemInitialized(fieldDropitems);
                                    }
                                }
                            } else if (payload.channel === 0x02) {
                                if (payload.data[0] == 0x00) {
                                    if (Game.events.characterStatus) {
                                        var returnValue = deserializeCharacter(BufferApi.splice(payload.data, 1));
                                        console.debug("Changed Character Status:", returnValue);
                                        Game.events.characterStatus(returnValue);
                                    }
                                } else if (payload.data[0] == 0x01) {
                                    if (Game.events.mobStatus) {
                                        var returnValue = deserializeMob(BufferApi.splice(payload.data, 1));
                                        console.debug("Changed Mob Status:", returnValue);
                                        Game.events.mobStatus(returnValue);
                                    }
                                } else if (payload.data[0] == 0x02) {
                                    if (Game.events.dropitemStatus) {
                                        var returnValue = deserializeDropitem(BufferApi.splice(payload.data, 1));
                                        console.debug("Changed DropItem Status:", returnValue);
                                        Game.events.dropitemStatus(returnValue);
                                    }
                                }
                            } else if (payload.channel === 0x03) {
                                if (payload.data[0] == 0x00) {
                                    if (Game.events.characterLoggedIn) {
                                        var char = deserializeCharacter(BufferApi.splice(payload.data, 37));
                                        char.name = payload.getStr(1, 32);
                                        char.x = payload.getInt(33, 2);
                                        char.z = payload.getInt(35, 2);
                                        console.debug("Character Logged In:", char);
                                        Game.events.characterLoggedIn(char);
                                    }
                                } else if (payload.data[0] == 0x01) {
                                    if (Game.events.mobLoggedIn) {
                                        var mob = deserializeMob(BufferApi.splice(payload.data, 5));
                                        mob.x = payload.getInt(1, 2);
                                        mob.z = payload.getInt(3, 2);
                                        console.debug("Mob Logged In:", mob);
                                        Game.events.mobLoggedIn(mob);
                                    }
                                } else if (payload.data[0] == 0x02) {
                                    if (Game.events.dropitemLoggedIn) {
                                        var dropitem = deserializeDropitem(BufferApi.splice(payload.data, 5));
                                        dropitem.x = payload.getInt(1, 2);
                                        dropitem.z = payload.getInt(3, 2);
                                        console.debug("DropItem Logged In:", dropitem);
                                        Game.events.dropitemLoggedIn(dropitem);
                                    }
                                } else if (payload.data[0] == 0x03) {
                                    if (Game.events.objectLoggedOut) {
                                        console.debug("Object Logged Out:", payload.getInt(1, 4));
                                        Game.events.objectLoggedOut(payload.getInt(1, 4));
                                    }
                                }
                            } else if (payload.channel === 0x04) {
                                if (Game.events.objectMoved) {
                                    var entityId = payload.getInt(0, 4);
                                    var entityMspd = payload.getInt(4);
                                    var entityX = payload.getInt(5, 2);
                                    var entityZ = payload.getInt(7, 2);
                                    var returnValue = {id: entityId, speed: entityMspd, x: entityX, z: entityZ};
                                    console.debug("Moved Object:", returnValue);
                                    Game.events.objectMoved(returnValue);
                                }
                            }
                        } else if (packet.channel === 0x03) {
                            errorReject({string: "window.error.message.disconnectedServer", retryable: false}, [loginReject, gameReject], false);
                        }
                    }
                });
                Game.socket.on("error", err => {
                    if (err.toString().includes("ECONNREFUSED")) {
                        errorReject({string: "window.error.message.connectionRefused", error: err, retryable: true}, [loginReject, gameReject]);
                    } else if (err.toString().includes("ETIMEDOUT") || err.toString().includes("ECONNRESET") || err.toString().includes("EPIPE") || err.toString().includes("This socket has been ended by the other party")) {
                        errorReject({string: "window.error.message.disconnectedServer", error: err, retryable: false}, [loginReject, gameReject]);
                    } else {
                        errorReject({string: "window.error.message.general", error: err, retryable: false}, [loginReject, gameReject]);
                    }
                });
                Game.socket.on("close", err => {
                    errorReject({string: "window.error.message.disconnectedServer", error: err, retryable: false}, [loginReject, gameReject]);
                });
            });
        },
        logout: function(close = true) {
            if (Game.socket) {
                send(Buffer.from([0x03]));
                Game.socket.destroy();
                Game.socket = null;
                if (close) window.close();
            }
        }
    },
    file: {
        loadMap: async function(path) {
            var map = new Map();
            await map.loadFromBuffer(await LoaderApi.loadAssetFile(path));
            return map;
        },
        loadAssetBuffer: async function(path) {
            return LoaderApi.toArrayBuffer(await LoaderApi.loadAssetFile(path));
        },
        loadAssetString: async function(path) {
            return (await LoaderApi.loadAssetFile(path)).toString();
        },
        loadThemeBuffer: async function(theme, path) {
            return LoaderApi.toArrayBuffer(await LoaderApi.loadThemeFile(theme, path));
        },
        loadThemeString: async function(theme, path) {
            return (await LoaderApi.loadThemeFile(theme, path)).toString();
        }
    },
    setting: {
        getAll: () => {
            return electron.ipcRenderer.sendSync("getAllSettings");
        },
        get: (keys, def = null) => {
            return electron.ipcRenderer.sendSync("getSetting", keys, def);
        },
        set: (keys, value) => {
            return electron.ipcRenderer.sendSync("setSetting", keys, value);
        }
    },
    getIcon: async function() {
        return "data:image/png;base64," + (await LoaderApi.loadAssetFile(electron.ipcRenderer.sendSync("getIconFile"))).toString("base64");
    },
    getInfo: async function() {
        return await electron.ipcRenderer.invoke("getInfo", null);
    },
    windows: {
        about: {
            loadBgm: async () => {
                return LoaderApi.toArrayBuffer(await LoaderApi.loadAssetFile("sounds/bgm/3.mp3"));
            },
            getIcon: async () => {
                return LoaderApi.toArrayBuffer(await LoaderApi.loadAssetFile(electron.ipcRenderer.sendSync("getIconFile")));
            },
            getCredit: async () => {
                return (await LoaderApi.loadAssetFile("credit.json")).toString();
            },
            getAsset: async (src) => {
                return await LoaderApi.loadAssetFile(src);
            }
        },
        mapEditor: {
            load: async function () {
                for (var mapTexture of await LoaderApi.listAssets("textures/maps")) {
                    var mapTexturePath = "textures/maps/" + mapTexture;
                    MapEditor.fileCache[mapTexturePath] = LoaderApi.toArrayBuffer(await LoaderApi.loadAssetFile(mapTexturePath));
                }
                for (var bgmPath of await LoaderApi.listAssets("sounds/bgm")) {
                    MapEditor.fileCache["sounds/bgm/" + bgmPath] = LoaderApi.toArrayBuffer(await LoaderApi.loadAssetFile("sounds/bgm/" + bgmPath));
                }
            },
            renewMap: function () {
                MapEditor.editingMap = new Map();
            },
            loadMap: async function (arrayBuffer) {
                MapEditor.editingMap = await MapEditor.editingMap.loadFromBuffer(Buffer.from(arrayBuffer));
            },
            getItem: function (key) {
                return MapEditor.editingMap[key];
            },
            setItem: function (key, value) {
                MapEditor.editingMap[key] = value;
            },
            save: async function () {
                await electron.ipcRenderer.invoke("mapEditor", { type: "saveFile", data: await MapEditor.editingMap.saveAsBuffer() });
            },
            getAsset: function (path) {
                return MapEditor.fileCache[path];
            },
            menu: {
                onObjectMenu: (func) => {
                    MapEditor.onObjectMenuEvents.push(func);
                },
                onMenu: (func) => {
                    MapEditor.onMenuEvents.push(func);
                },
                object: async (informations, isFloor) => await electron.ipcRenderer.invoke("mapEditor", { type: "openObjectMenu", informations: informations, isFloor: isFloor })
            }
        }
    }
});

function send(content) {
    if (Game.socket) Game.socket.write(content);
    return content;
}
function sendEncrypt(content) {
    var encryptedData = CryptApi.encrypt(content, Game.key, Game.iv);
    send(Buffer.concat([Buffer.from([0x02]), BufferApi.intToBuffer(encryptedData.length, 2), encryptedData]));
    return content;
}
function errorReject(err, rejects = [], sendLogout = true) {
    if (Game.socket) {
        if (sendLogout) send(Buffer.from([0x03]));
        Game.socket.destroy();
        Game.socket = null;
    }
    for (var reject of rejects) {
        if (reject !== null) {
            reject(err);
            break;
        }
    }
}
function deserializeEntity(data) {
    return {
        id: BufferApi.bufferToInt(BufferApi.splice(data, 0, 4)),
        hp: BufferApi.bufferToInt(BufferApi.splice(data, 4, 3)),
        maxhp: BufferApi.bufferToInt(BufferApi.splice(data, 7, 3)),
        sp: BufferApi.bufferToInt(BufferApi.splice(data, 10, 3)),
        maxsp: BufferApi.bufferToInt(BufferApi.splice(data, 13, 3)),
        level: BufferApi.bufferToInt(BufferApi.splice(data, 16, 2)),
        exp: BufferApi.bufferToInt(BufferApi.splice(data, 18, 4)),
        maxexp: BufferApi.bufferToInt(BufferApi.splice(data, 22, 4)),
        status: {
            str: BufferApi.bufferToInt(BufferApi.splice(data, 26, 1)),
            agi: BufferApi.bufferToInt(BufferApi.splice(data, 27, 1)),
            vit: BufferApi.bufferToInt(BufferApi.splice(data, 28, 1)),
            int: BufferApi.bufferToInt(BufferApi.splice(data, 29, 1)),
            dex: BufferApi.bufferToInt(BufferApi.splice(data, 30, 1)),
            luk: BufferApi.bufferToInt(BufferApi.splice(data, 31, 1))
        },
        substatus: {
            atk: BufferApi.bufferToInt(BufferApi.splice(data, 32, 2)),
            def: BufferApi.bufferToInt(BufferApi.splice(data, 34, 2)),
            mspd: BufferApi.bufferToInt(BufferApi.splice(data, 36, 1)),
            aspd: BufferApi.bufferToInt(BufferApi.splice(data, 37, 1))
        }
    };
}
function deserializeCharacter(data) {
    var character = deserializeEntity(data);
    character.texture_id = BufferApi.bufferToInt(BufferApi.splice(data, 38, 4));
    character.cloth_id = BufferApi.bufferToInt(BufferApi.splice(data, 42, 4));
    character.permission = BufferApi.bufferToInt(BufferApi.splice(data, 46, 1));
    return character;
}
function deserializeMob(data) {
    var mob = deserializeEntity(data);
    mob.mob_id = BufferApi.bufferToInt(BufferApi.splice(data, 38, 2));
    return mob;
}
function deserializeDropitem(data) {
    return {
        id: BufferApi.bufferToInt(BufferApi.splice(data, 0, 4)),
        item: {
            id: BufferApi.bufferToInt(BufferApi.splice(data, 4, 3)),
            count: BufferApi.bufferToInt(BufferApi.splice(data, 7, 1))
        }
    };
}