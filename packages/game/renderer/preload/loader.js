const electron = require("electron");
const fs = require("fs").promises;
const path = require("path");

function xor(a, b) {
    var length = Math.max(a.length, b.length);
    var buffer = Buffer.alloc(length);

    for (var i = 0; i < length; ++i) {
        buffer[i] = a[i] ^ b[i];
    }

    return buffer;
}

module.exports = {
    listAssets: async (file) => {
        if (await (await fs.stat(electron.ipcRenderer.sendSync("getMainAssetPath"))).isDirectory()) {
            return await fs.readdir(path.join(electron.ipcRenderer.sendSync("getMainAssetPath"), file));
        }
    },
    loadAssetFile: async (file) => {
        if (await (await fs.stat(electron.ipcRenderer.sendSync("getMainAssetPath"))).isDirectory()) {
            return await fs.readFile(path.join(electron.ipcRenderer.sendSync("getMainAssetPath"), file));
        }
    },
    loadThemeFile: async (theme, file) => {
        return await fs.readFile(path.join(electron.ipcRenderer.sendSync("getUserPath"), "Themes", theme, file));
    },
    toArrayBuffer: (buffer) => {
        var ab = new ArrayBuffer(buffer.length);
        var view = new Uint8Array(ab);
        for (var i = 0; i < buffer.length; ++i) {
            view[i] = buffer[i];
        }
        return ab;
    }
};
