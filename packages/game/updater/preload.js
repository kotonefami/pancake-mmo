const electron = require("electron");
const ofs = require("original-fs");
const path = require("path");
const https = require("https");

electron.contextBridge.exposeInMainWorld("preload", {
    setProgress: progress => electron.ipcRenderer.sendSync("setProgress", progress),
    getUpdates: () => electron.ipcRenderer.sendSync("getUpdates"),
    getUpdate: async (update) => {
        return new Promise((resolve, reject) => {
            var received_bytes = 0;
            var total_bytes = 0;

            var localFilePath = path.join(electron.ipcRenderer.sendSync("getUpdatesPath"), update.localFile);
            var outStream = ofs.createWriteStream(localFilePath);

            console.log(`Downloading ${update.remoteFile} as ${localFilePath}...`);

            https.request({
                protocol: "https:",
                host: electron.ipcRenderer.sendSync("getHubServer").split(":")[0],
                port: electron.ipcRenderer.sendSync("getHubServer").split(":")[1],
                path: "/updates/" + update.remoteFile,
                method: "GET",
                headers: {
                    "User-Agent": "PancakeCliUpdater"
                }
            }, (response) => {
                if (Math.floor(response.statusCode / 100) >= 4) {
                    if (ofs.existsSync(localFilePath)) {
                        ofs.rmSync(localFilePath);
                    }
                    reject({
                        code: "HTTP_ERROR",
                        status: response.statusCode
                    });
                } else {
                    total_bytes = parseInt(response.headers["content-length"]);
                }
                response.on("data", (chunk) => {
                    received_bytes += chunk.length;
                    electron.ipcRenderer.sendSync("setProgress", received_bytes / total_bytes);
                    update.progress(received_bytes, total_bytes);
                    outStream.write(chunk);
                });
                response.on("error", (err) => {
                    if (ofs.existsSync(localFilePath)) {
                        ofs.rmSync(localFilePath);
                    }
                    reject({
                        code: "GENERAL_ERROR",
                        error: err
                    });
                });
                response.on("close", () => {
                    console.log(`Downloaded ${update.remoteFile}!`);
                    electron.ipcRenderer.sendSync("setProgress", -1);
                    outStream.end();
                    resolve();
                });
            }).end();
        });
    },
    startPowerSaveBlocker: (type) => electron.ipcRenderer.sendSync("startPowerSaveBlocker", type),
    stopPowerSaveBlocker: (id) => electron.ipcRenderer.sendSync("stopPowerSaveBlocker", id),
    relaunchApp: () => electron.ipcRenderer.sendSync("relaunchApp"),
    quitApp: () => electron.ipcRenderer.sendSync("quitApp")
});
