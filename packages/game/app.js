const electron = require("electron");
const fs = require("fs");
const ofs = require("original-fs");
const path = require("path");
const url = require("url");
const https = require("https");
const crypto = require("crypto");
electron.app.commandLine.appendArgument("disable-frame-rate-limit");
electron.app.commandLine.appendArgument("enable-precise-memory-info");
// electron.app.commandLine.appendArgument("disable-gpu-vsync");
electron.app.commandLine.appendSwitch("js-flags", "--expose-gc");

electron.app.setName("Pancake");
process.name = electron.app.getName();

const isBuildVersion = false;

const isWin = process.platform === "win32";
const isMac = process.platform === "darwin";

const rootPath = electron.app.getPath("userData");
const userPath = path.join(rootPath, "Data");
const clientPath = path.join(rootPath, "Client");
const assetsPath = path.join(clientPath, "Assets");
const updatesPath = path.join(clientPath, "Updates");

const mainAssetPath = (isBuildVersion ? path.join(assetsPath, "main.asar") : path.join(__dirname, "assets/main/"));
const rendererPath = (isBuildVersion ? path.join(clientPath, "renderer.asar") : path.join(__dirname, "renderer"));
const updaterPath = (isBuildVersion && fs.existsSync(path.join(clientPath, "updater.asar")) ? path.join(clientPath, "updater.asar") : path.join(__dirname, "updater"));

const aboutWindowPath = path.join("windows", "about", "index.html");
const mapEditorWindowPath = path.join("windows", "mapEditor", "index.html");

const settingFilePath = path.join(userPath, "Setting");

var settings = (() => {
    try {
        if (fs.existsSync(settingFilePath)) {
            return JSON.parse(fs.readFileSync(settingFilePath));
        } else {
            return {};
        }
    } catch {
        return {};
    }
})();

const hubServer = getSetting(["hubServer"], "hub.pancake.kotone-fami.com:7900");

const iconFile = "textures/misc/icon-alpha.png";

/*
/Client/ クライアント（レンダラー）格納パス
/Client/Assets/ アセット格納パス
/Client/Updates/ アップデートするクライアントの格納パス。このパスに存在するファイルはasar読み込み前の起動時に差し替えられます。
/Data/Themes/ テーマ格納パス


Pancake改造について
    DevTools有効→デバッグモード有効→エクスプロイトモード有効

    デバッグモード
        デバッグモードでは通常では公開されないローカルAPIがDevToolsから使用可能になる。
        なおProxyオブジェクトの関係上、DevToolsのサジェストにはローカルAPIは表示されない。

        前提
            なし
        有効にする方法
            1. DevToolsをオンにするために設定のdebug.canOpenDevToolsフラグをオンし、再起動する
            2. pancake.debug.enable()を実行する

    

    エクスプロイトモード
        前提
            デバッグモード


【機密】エクスプロイトモードを有効にする方法
Letterbombを使用するためメッセージ実装待ち

設定項目一覧
    theme [default]: テーマID
    masterVolume [1.0]: マスター音量
    bgmVolume [0.5]: BGM音量
    seVolume [1.0]: SE音量
    _autoLoginUserName [null]: 自動ログインユーザー名
    _autoLoginPassword [null]: 自動ログインパスワード
    _autoLoginServerID [null]: 自動ログインサーバーID
    debug.canOpenDevTools [false]: DevToolsを開けるかどうか
    debug.isEnabled [false]: デバッグモードが有効かどうか

API一覧
    pancake.core コアAPI
    pancake.debug デバッグAPI
    [未作成。]

pancake.debug.enable() すると、exposeOnDebug が有効になっているLocalApiにアクセス可能になります。

TODO: Play/PauseボタンでBGMを停止できないようにする

2021年9月30日 木曜日 20:38 作成開始

起動オプションについて
    --updater: アップデートがあるかどうかにかかわらず、アップデーターを起動する。

Localeの特殊フォーマット
    [#ff0000] 色を変更開始します。
    [#] 色の変更を終了します。
    [+] 改行します。

音が出ない場合はオーディオドライバを再起動してみてください。
*/

electron.app.whenReady().then(async () => {

    if (!fs.existsSync(userPath)) await fs.promises.mkdir(userPath, {recursive: true});
    if (!fs.existsSync(clientPath)) await fs.promises.mkdir(clientPath, {recursive: true});
    if (!fs.existsSync(assetsPath)) await fs.promises.mkdir(assetsPath, {recursive: true});
    if (!fs.existsSync(updatesPath)) await fs.promises.mkdir(updatesPath, {recursive: true});

    const info = await getInfo();
    const appMenu = [
        { label: electron.app.getName() + " について", id: "about", enabled: false, click: openAboutWindow },
        { label: "バージョン情報", submenu: [
            { label: "アプリケーション: " + info.version.game.app, enabled: false },
            { label: "レンダラー: " + info.version.game.renderer, enabled: false },
            { label: "アセット: " + info.version.game.assets, enabled: false },
            { label: "アップデーター: " + info.version.game.updater, enabled: false }
        ] },
        { type: "separator" },
        // { label: "環境設定", accelerator: "CmdOrCtrl+,", click: openPreferences },
        // { type: "separator" },
        { label: electron.app.getName() + " を終了", role: "quit" }
    ];
    electron.Menu.setApplicationMenu(electron.Menu.buildFromTemplate([
        ...(isMac ? [{
            label: electron.app.getName(),
            submenu: appMenu
        }] : []),
        {
            label: "編集",
            submenu: [
                { role: "undo", label: "取り消す" },
                { role: "redo", label: "やり直す" },
                { type: "separator" },
                { role: "cut", label: "カット" },
                { role: "copy", label: "コピー" },
                { role: "paste", label: "ペースト" },
                { type: "separator" },
                { role: "selectAll", label: "すべて選択" }
            ]
        },
        ...(getSetting(["debug", "isEnabled"], false) ? [{
            label: "デバッグ",
            submenu: [
                { label: "スクリプトを再読み込み", role: "reload" },
                { label: "スクリプトを強制的に再読み込み", role: "forcereload" },
                { type: "separator" },
                { label: "開発者ツールを開く", role: "toggledevtools", enabled: getSetting(["debug", "canOpenDevTools"], false) },
                { type: "separator" },
                { label: "マップエディター を開く", accelerator: "CmdOrCtrl+Shift+Alt+M", id: "openMapEditor", enabled: false, click: openMapEditor }
            ]
        }] : []),
        {
            label: "ウィンドウ",
            submenu: [
                { label: "最小化", role: "minimize" },
                { label: "閉じる", role: "close", accelerator: "CmdOrCtrl+W" },
                ...(!isMac ? [
                    { type: "separator" },
                    ...appMenu
                ] : [])
            ]
        }
    ]));

    // アップデートの適用
    for (var file of await fs.promises.readdir(updatesPath)) {
        if (!file.startsWith(".")) {
            var filePath = path.join(updatesPath, file);
            var overwritePath = path.join(clientPath, file.replace(/.*\/(.*\..*)$/g, "$1"));
            await ofs.promises.rename(filePath, overwritePath);
        }
    }

    // アップデートの取得
    var updates = await new Promise(async (resolve, reject) => {
        try {
            async function canLookup(hostname) {
                return new Promise((resolve_, reject_) => {
                    require("dns").lookup(hostname, (err, address, family) => {
                        if (err) resolve_(false);
                        resolve_(true);
                    });
                });
            }
            if (await canLookup("google.com") || await canLookup("twitter.com") || await canLookup("facebook.com") || await canLookup("discord.com") || await canLookup("apple.com") || await canLookup("mozilla.org")) {
                if (await canLookup(hubServer.split(":")[0])) {
                    https.request({
                        protocol: "https:",
                        host: hubServer.split(":")[0],
                        port: hubServer.split(":")[1],
                        path: "/updates/info",
                        method: "GET",
                        headers: {
                            "User-Agent": "PancakeCliUpdater"
                        }
                    }, (response) => {
                        var data = [];
                        response.on("data", (chunk) => {
                            data.push(chunk);
                        }).on("end", () => {
                            if (response.statusCode === 200) {
                                resolve(JSON.parse(Buffer.concat(data).toString()));
                            } else {
                                resolve({ files: {}, error: "HTTP", status: response.statusCode });
                            }
                        }).on("error", (e) => {
                            console.error(e);
                            resolve({ files: {}, error: e });
                        });
                    }).on("error", (e) => {
                        console.error(e);
                        resolve({ files: {}, error: e });
                    }).end();
                } else {
                    resolve({ files: {}, error: e });
                }
            } else {
                resolve({ files: {}, error: "CANNOT_CONNECT_HUB" });
            }
        } catch (e) {
            resolve({ files: {}, error: e });
        }
    });

    // アップデート必要ファイルのリストアップ、アップデート情報の上書き
    var updateFiles = {};
    for (var [localFile, fileInfo] of Object.entries(updates.files)) {
        if (!fs.existsSync(path.join(clientPath, localFile))) {
            updateFiles[localFile] = fileInfo;
            continue;
        }
        var localFileHash = crypto.createHash("md5").update(await ofs.promises.readFile(path.join(clientPath, localFile)), "binary").digest("hex");
        if (fileInfo.hash !== localFileHash) {
            updateFiles[localFile] = fileInfo;
        }
    }
    updates.files = updateFiles;

    // CSP設定
    require("./libraries/csp.js").setCSP(electron.session.defaultSession, {
        // // 別の Fetch ディレクティブに対する代替として提供します。
        "default-src": ["self", "blob:"],
        // script インターフェースによってロードされる URL を制限します。
        "connect-src": ["self", "blob:", "wss:"],
        // 画像や favicon に対する有効なソースを定義します。
        "img-src": ["self", "blob:", "data:"],
        // ウェブワーカーと、 <frame> や <iframe> のような要素によってロードされる入れ子状の閲覧コンテキストに対する有効なソースを定義します。
        "child-src": [],
        // @font-face によってロードされるフォントに対する有効なソースを指定します。
        "font-src": [],
        // <frame> や <iframe> のような要素によってロードされる入れ子状のコンテンツの閲覧に対する有効なソースを指定します。
        "frame-src": ["self", "https:"],
        // アプリケーションのマニフェストファイルに対する有効なソースを指定します。
        "manifest-src": [],
        // <audio>、<video> や <track> 要素によってロードするメディアに対する有効なソースを指定します。
        "media-src": [],
        // <object>、 <embed> や <applet> 要素に対する有効なソースを指定します。
        "object-src": [],
        // 事前にフェッチされるか描画される有効なソースを指定します。
        "prefetch-src": [],
        // JavaScript に対する有効なソースを指定します。
        "script-src": ["self", "blob:", "sha256-jguFW/qT+nLQDXiYuUfdT8PQFqfC5zva4HAcenhnNfo="],
        // JavaScript の <script> 要素に対する有効なソースを指定します。
        "script-src-elem": [],
        // JavaScript のインラインイベントハンドラーに対する有効なソースを指定します。
        "script-src-attr": [],
        // スタイルシートに対する有効なソースを指定します。
        "style-src": ["self", "blob:", "unsafe-inline"],
        // スタイルシートの <style> および <link> 要素に rel="stylesheet" がついたもののに対する有効なソースを指定します。
        "style-src-elem": [],
        // 個々の DOM 要素に適用されるインラインスタイルの有効なソースを指定します。
        "style-src-attr": [],
        // Worker, SharedWorker, ServiceWorker スクリプトに対する有効なソースを指定します。
        "worker-src": [],
        // 文書の <base> 要素で使用される URL を制限します。
        "base-uri": [],
        // 指定のコンテキストからフォームの送信先として使用される URL を制限します。
        "form-action": [],
        // <frame>, <iframe>, <object>, <embed>, もしくは <applet> によってページに埋め込まれた有効な親を指定します。
        "frame-ancestors": [],
        // <form> (form-action が指定されていない場合), <a>, window.location, window.open, など、あらゆる方法で文書からナビゲーションを行うことができる URL を制限します。
        "navigate-to": [],
        // 安全でない URL (HTTP で提供されているもの) をすべて安全な URL (HTTPS で提供されているもの) に置き換えたかのように扱うようにユーザエージェントに指示します。
        // "upgradeInsecureRequests": true,
        // // ページが HTTPS を使用して読み込まれた際に、 HTTP を使用して資産を読み込むことを防止します。
        "blockAllMixedContent": true
    });

    electron.ipcMain.on("relaunchApp", (event) => {
        electron.app.relaunch({args: process.argv.slice(1).filter(a => a !== "--updater")});
        electron.app.exit();
        event.returnValue = true;
    });
    electron.ipcMain.on("quitApp", () => electron.app.quit());
    electron.ipcMain.handle("getInfo", getInfo);
    electron.ipcMain.on("getUserPath", (event) => event.returnValue = userPath);
    electron.ipcMain.on("getUpdatesPath", (event) => event.returnValue = updatesPath);
    electron.ipcMain.on("getMainAssetPath", (event) => event.returnValue = mainAssetPath);
    electron.ipcMain.on("getIconFile", (event) => event.returnValue = iconFile);
    electron.ipcMain.on("getHubServer", (event) => event.returnValue = hubServer);
    electron.ipcMain.on("getUpdates", (event) => event.returnValue = updates);
    electron.ipcMain.on("getAllSettings", (event) => event.returnValue = settings);
    electron.ipcMain.on("getSetting", (event, keys, def = null) => event.returnValue = getSetting(keys, def));
    electron.ipcMain.on("setSetting", (event, keys, value) => event.returnValue = setSetting(keys, value));
    electron.ipcMain.on("setProgress", (event, progress) => event.returnValue = electron.BrowserWindow.fromWebContents(event.sender).setProgressBar(progress));
    electron.ipcMain.on("startPowerSaveBlocker", (event, type) => event.returnValue = electron.powerSaveBlocker.start(type));
    electron.ipcMain.on("stopPowerSaveBlocker", (event, id) => event.returnValue = electron.powerSaveBlocker.stop(id));
    electron.ipcMain.handle("mapEditor", async (event, msg) => {
        if (msg.type === "openObjectMenu") {
            var informationMenues = [];
            if (msg.informations.length > 0) {
                informationMenues = msg.informations.map(information => {
                    return {
                        label: information,
                        enabled: false
                    };
                });
                informationMenues.push({type: "separator"});
            }
            genMenu(...informationMenues, {
                label: "床",
                type: "checkbox",
                checked: msg.isFloor,
                click: () => event.sender.send("openObjectMenu", "attributeFloor")
            }).popup();
        } else if (msg.type === "saveFile") {
            const path = electron.dialog.showSaveDialogSync(mapEditorWindow, {
                buttonLabel: "保存",
                filters: [
                    {name: "マップデータ", extensions: ["pancakemap"]},
                ],
                properties: ["createDirectory"]
            });
            if (path === undefined) return;

            await fs.promises.writeFile(path, msg.data);
            electron.shell.showItemInFolder(path);
        }
    });

    electron.app.on("render-process-gone", async (event, webContents, details) => {
        if (details.reason !== "clean-exit") {
            const result = await electron.dialog.showMessageBox({
                message: `レンダラープロセスが異常終了 (${details.exitCode}) しました。\n\nアプリケーションを再起動しますか？`,
                type: "warning",
                buttons: ["再起動", "終了"],
                defaultId: 0
            });
            if (result.response === 0) {
                electron.app.relaunch();
            } else {
                electron.app.exit();
            }
        }
    });
    electron.app.on("window-all-closed", () => electron.app.quit());
    electron.app.on("before-quit", () => fs.writeFileSync(settingFilePath, JSON.stringify(settings)));
    electron.session.defaultSession.on("will-download", (event, item, webContents) => event.preventDefault());

    // 起動
    (electron.Menu.getApplicationMenu().getMenuItemById("about") || {}).enabled = true;
    (electron.Menu.getApplicationMenu().getMenuItemById("openMapEditor") || {}).enabled = true;
    if (process.argv.includes("--map-editor")) {
        openMapEditor();
    } else if (process.argv.includes("--about")) {
        openAboutWindow();
    } else if (Object.keys(updates.files).length !== 0 || process.argv.includes("--updater")) {
        openUpdater();
    } else {
        openMainWindow();
    }
});

async function getInfo() {
    async function getJson(asarPath) {
        try {
            return JSON.parse(await fs.promises.readFile(path.join(asarPath, "info.json")));
        } catch (e) {
            console.error(e);
            return {
                version: "不明"
            };
        }
    }
    var assetsInfo = await getJson(mainAssetPath);
    var rendererInfo = await getJson(rendererPath);
    var updaterInfo = await getJson(updaterPath);
    return {
        name: electron.app.getName(),
        version: {
            game: {
                app: electron.app.getVersion(),
                renderer: rendererInfo.version,
                assets: assetsInfo.version,
                updater: updaterInfo.version
            },
            node: process.versions.node,
            electron: process.versions.electron,
            chrome: process.versions.chrome,
            v8: process.versions.v8
        },
        details: {
            renderer: rendererInfo,
            assets: assetsInfo,
            updater: updaterInfo
        }
    };
}
function genMenu() {
    var menu = new electron.Menu();
    Array.from(arguments).map(m => menu.append(new electron.MenuItem(m)));
    return menu;
}
function getSetting(args, def = null) {
    var settingPointer = settings;
    for (var arg of args) {
        if (arg in settingPointer) {
            settingPointer = settingPointer[arg];
        } else {
            return def;
        }
    }
    return settingPointer;
}
function setSetting(args, value) {
    var settingPointer = settings;
    var containerArgs = args.splice(0, args.length - 1);
    for (var arg of containerArgs) {
        if (arg in settingPointer) {
            settingPointer = settingPointer[arg];
        } else {
            return;
        }
    }
    settingPointer[args.at(-1)] = value;
}

function openWindow(endpoint, options) {
    const window = new electron.BrowserWindow(Object.assign({
        show: false,
        icon: path.resolve(mainAssetPath, iconFile),
        ...(options.banner ? {
            transparent: true,
            resizeable: false,
            fullscreenable: false,
            frame: false,
            shadow: false
        } : {
            backgroundColor: "#000000"
        })
    }, options));
    window.loadFile(endpoint);
    window.once("ready-to-show", () => window.show());
    window.webContents.on("will-navigate", (event, link) => {
        event.preventDefault();
        if (event.sender.getURL().endsWith(aboutWindowPath) || (new url.URL(link)).hostname === hubServer) {
            electron.shell.openExternal(link);
        }
    });
    window.webContents.on("devtools-opened", () => {
        if (!getSetting(["debug", "canOpenDevTools"], false)) window.webContents.closeDevTools();
    });

    if (isWin) {
        // window.setMenuBarVisibility(false);
    }
}
function openMainWindow() {
    var workAreaSize = electron.screen.getPrimaryDisplay().workAreaSize;
    openWindow(path.resolve(rendererPath, "index.html"), {
        width: workAreaSize.width,
        height: workAreaSize.height,
        minWidth: 900,
        minHeight: 600,
        webPreferences: {preload: path.join(rendererPath, "preload", "preload.js"), sandbox: false}
    });
}
function openMapEditor() {
    openWindow(path.resolve(rendererPath, mapEditorWindowPath), {
        width: 900,
        height: 600,
        minWidth: 900,
        minHeight: 600,
        webPreferences: {preload: path.join(rendererPath, "preload", "preload.js")}
    });
}
function openAboutWindow() {
    openWindow(path.resolve(rendererPath, aboutWindowPath), {
        width: 600,
        height: 400,
        resizable: false,
        fullscreenable: false,
        webPreferences: {preload: path.join(rendererPath, "preload", "preload.js")}
    });
}
function openUpdater() {
    openWindow(path.resolve(updaterPath, "index.html"), {
        width: 500,
        height: 590,
        banner: true,
        webPreferences: {preload: path.join(updaterPath, "preload.js")}
    });
}