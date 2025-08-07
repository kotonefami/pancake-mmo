/* # おやつは200zまでです！ # */

window.open = () => false;

if (gc) gc();
window.addEventListener("beforeunload", () => {if (gc) gc()});

const pancake = (function() {

    var isDebug = preload.setting.get(["debug", "isEnabled"], false);
    var isStarted = false;
    var isFontLoaded = false;
    var exposeOnDebugApis = [];
    var isHtmlLoaded = false;
    var whenHtmlLoadResolves = [];

    window.onload = () => {
        isHtmlLoaded = true;
        whenHtmlLoadResolves.map(resolve => resolve(true));
    };

    function setProxy(object) {
        const propNames = Object.getOwnPropertyNames(object);

        var proxiedObject = object;

        for (var name of propNames) {
            var value = object[name];

            if (value && typeof value === "object") {
                proxiedObject[name] = setProxy(value);
            }
        }

        return new Proxy(proxiedObject, {
            get(target, prop, reciever) {
                if (isDebug && exposeOnDebugApis.includes(prop)) {
                    return LocalApi[prop];
                } else {
                    return Reflect.get(...arguments);
                }
            },
            set(target, prop, value) {},
            deleteProperty(target, prop) {},
            setPrototypeOf(target, proto) {},
            defineProperty(target, key, descriptor) {}
        });
    }
    async function loadFonts() {
        if (isFontLoaded) return;

        var manifest = [];

        manifest.push({ "name": "M_PLUS_Rounded_1c", "fontName": "M_PLUS_Rounded_1c", "type": "font", "path": "fonts/M_PLUS_Rounded_1c/MPLUSRounded1c-Regular.ttf", "style": "normal", "weight": 400 });
        manifest.push({ "name": "M_PLUS_Rounded_1c", "fontName": "M_PLUS_Rounded_1c", "type": "font", "path": "fonts/M_PLUS_Rounded_1c/MPLUSRounded1c-Bold.ttf", "style": "normal", "weight": 800 });

        await LocalApi.Loader.load(manifest, LocalApi.Theme.getId());
    }
    async function waitToHtmlLoad() {
        if (isHtmlLoaded) {
            return true;
        } else {
            return new Promise((resolve, reject) => {
                whenHtmlLoadResolves.push(resolve);
            });
        }
    }

    var Api = {
        core: {
            exposeApi: (name, func, options = {}) => {
                if (!(name in Api)) {
                    var options_ = Object.assign({

                    }, options);

                    Api[name] = setProxy(func(Api));
                } else {
                    console.error("Already exposed API: " + name);
                }
            },
            exposeLocalApi: (name, func, options = {}) => {
                if (!(name in LocalApi)) {
                    var options_ = Object.assign({
                        exposeOnDebug: false
                    }, options);

                    LocalApi[name] = func(LocalApi);

                    if (options_.exposeOnDebug) {
                        exposeOnDebugApis.push(name);
                    }
                } else {
                    console.error("Already exposed API: " + name);
                }
            },
            exposeScene: (name, func) => {
                if (!(name in Scene))  {
                    Scene[name] = func;
                } else {
                    console.error("Already added Scene: " + name);
                }
            },
            loadFonts: async () => {
                await loadFonts();
            },
            start: async () => {
                if (isStarted) {
                    console.error("Already started");
                    return;
                }
                isStarted = true;

                var info = await preload.getInfo();
                console.log(
                    `%c %c${info.name}%c\nApplication ${info.version.game.app}\nRenderer ${info.version.game.renderer}\nAssets ${info.version.game.assets}\nUpdater ${info.version.game.updater}\n\nElectron ${info.version.electron}\nChrome ${info.version.chrome}\nNode.js ${info.version.node}\nthree.js r${__THREE__}\nstats.js r${__STATS__} (Modified)\n\nMade by Kotone Fami\n\n*^_^*%c `,
                    "padding: 30px; margin: -10px 0px -10px -10px; font-size: 20px; background-size: contain; background-repeat: no-repeat; background-position: center; background-image: url(" + await preload.getIcon() + ");",
                    "color: #ffcc00; font-size: 20px;",
                    "padding-bottom: 2px; font-size: 12px; color: gray; text-align: right;",
                    "padding-bottom: 15px;"
                );

                await waitToHtmlLoad();
                console.debug("Starting game...");

                await LocalApi.Mask.show(0);

                LocalApi.Locale.set(await LocalApi.Loader.load({"name": "locale/default", "type": "json", "path": "locale.json"}));
                await LocalApi.Theme.init();
                await loadFonts();
                await (async function loadAssets() {
                    var manifest = [];

                    // Load general assets
                    manifest.push({"name": "maps/0", "type": "map", "path": "maps/ixcia.pancakemap"});
                    manifest.push({"name": "maps/10", "type": "map", "path": "maps/cdomain_0.pancakemap"});
                    manifest.push({"name": "textures/misc/shadow", "type": "texture", "path": "textures/misc/shadow.png"});
                    manifest.push({"name": "textures/misc/3d_cursor", "type": "texture", "path": "textures/misc/3d_cursor.png"});
                    manifest.push({"name": "textures/misc/pancake_icon", "type": "image", "path": "textures/misc/pancake-icon.png"});

                    // Load cursors
                    manifest.push({"name": "textures/cursor/normal", "type": "image", "path": "textures/cursor/normal.gif"});
                    manifest.push({"name": "textures/cursor/point", "type": "image", "path": "textures/cursor/point.gif"});
                    manifest.push({"name": "textures/cursor/point_click", "type": "image", "path": "textures/cursor/point_click.gif"});
                    manifest.push({"name": "textures/cursor/rotate", "type": "image", "path": "textures/cursor/rotate.gif"});

                    // Load entity texture
                    for (var entity of [0, 4294967295]) {
                        for (var i = 0; i < 8; i++) {
                            manifest.push({"name": `textures/entity/${entity}/${i}a`, "type": "texture", "path": `textures/entity/${entity}/${i}a.png`});
                            manifest.push({"name": `textures/entity/${entity}/${i}b`, "type": "texture", "path": `textures/entity/${entity}/${i}b.png`});
                        }
                    }

                    // Load cloth texture
                    for (var cloth of [0, 4294967295]) {
                        for (var i = 0; i < 8; i++) {
                            manifest.push({"name": `textures/cloth/${cloth}/${i}`, "type": "texture", "path": `textures/cloth/${cloth}/${i}.png`});
                            manifest.push({"name": `textures/cloth/${cloth}/sitting_${i}`, "type": "texture", "path": `textures/cloth/${cloth}/sitting_${i}.png`});
                        }
                    }

                    // Load map texture
                    // TODO: ここをreaddirで自動化したいなぁ〜〜〜
                    manifest.push({"name": `textures/maps/floor00`, "type": "texture", "path": `textures/maps/floor00.png`});
                    manifest.push({"name": `textures/maps/floor01`, "type": "texture", "path": `textures/maps/floor01.png`});
                    manifest.push({"name": `textures/maps/floor02`, "type": "texture", "path": `textures/maps/floor02.png`});
                    manifest.push({"name": `textures/maps/wall00`, "type": "texture", "path": `textures/maps/wall00.png`});
                    manifest.push({"name": `textures/maps/grass00`, "type": "texture", "path": `textures/maps/grass00.png`});

                    // Load BGM
                    // TODO: wav→mp3の順に読み込んでくれないかな。ThemeWav>AssetWav>ThemeMP3>AssetMP3
                    // for (var i = 0; i < 9; i++) {
                    //     manifest.push({"name": `sounds/bgm/${i}`, "type": "bgm", "path": `sounds/bgm/${i}.mp3`});
                    // }
                    // manifest.push({"name": `sounds/bgm/1`, "type": "bgm", "path": `sounds/bgm/1.mp3`});

                    // Load SE
                    manifest.push({"name": `sounds/se/click`, "type": "se", "path": `sounds/se/click.wav`});

                    manifest.push({"name": "sounds/bgm/meta", "type": "json", "path": "sounds/bgm/meta.json"});

                    // manifest.push({"name": "reimu", "type": "mmd", "path": "reimu/霊夢 [にがもん式]Ver 0.1_s05a.pmx"});
                    // manifest.push({"name": "illya", "type": "mmd", "path": `illya/Illya_431_Trial.pmx`});
                    // manifest.push({"name": "miyu", "type": "mmd", "path": `miyu/Miyu_453UniSp(Trial).pmx`});
                    // manifest.push({"name": "chloe", "type": "mmd", "path": `chloe/Chloe_440UniS(Trial).pmx`});

                    await LocalApi.Loader.load(manifest, LocalApi.Theme.getId());
                })();
                await LocalApi.Cursor.init();

                pancake.core.exposeApi("debug", function() {
                    var stats = null;
                    var debugInfo = {};
                    var debugInfoWindow = null;
                    var debugInfoText = null;
                    var debugObjects = [];

                    function refresh() {
                        if (isDebug) {
                            debugInfoWindow.show();
                        } else {
                            debugInfoWindow.hide();
                        }
                        LocalApi.Setting.set(["debug", "isEnabled"], isDebug);
                        debugInfoText.innerHTML = "";
                        for (var [key, value] of Object.entries(debugInfo)) {
                            debugInfoText.innerHTML += "<li>" + key + " : " + value + "</li>";
                        }
                    }

                    stats = new Stats(width=100, height=60);
                    debugInfoWindow = LocalApi.Window.createWindow();
                    debugInfoWindow.window.setAttribute("type", "debug");
                    debugInfoWindow.title.textContent = LocalApi.Locale.get("window.debug.title");
                    debugInfoWindow.content.appendChild(stats.dom);
                    debugInfoWindow.content.style.cssText = "display:flex;flex-direction:column;";
                    debugInfoText = document.createElement("ul");
                    debugInfoText.id = "debug";
                    debugInfoWindow.footer.appendChild(debugInfoText);
                    debugInfoWindow.define();
                    refresh();

                    const themeChangeWindow = LocalApi.Window.createWindow();
                    themeChangeWindow.window.setAttribute("type", "themeChange");
                    themeChangeWindow.title.textContent = LocalApi.Locale.get("window.themeChange.title");
                    themeChangeWindow.define();

                    return {
                        enable: async function() {
                            if (!isDebug && await LocalApi.Window.createConfirmWindow(LocalApi.Locale.get("window.debugConfirm.title"), LocalApi.Locale.getAsDom("window.debugConfirm.message"))) {
                                isDebug = true;
                                refresh();
                            }
                        },
                        disable: function() {
                            isDebug = false;
                            refresh();
                        },
                        get isEnabled() {
                            return isDebug;
                        },
                        get stats() {
                            return stats;
                        },
                        setText: function(key, value) {
                            if (debugInfo[key] != value) {
                                debugInfo[key] = value;
                                refresh();
                            }
                        },
                        removeText: function(key) {
                            delete debugInfo[key];
                        },
                        clearText: function() {
                            debugInfo = [];
                        }
                    };
                });

                var _autoLoginUserName = LocalApi.Setting.get(["userName"]);
                var _autoLoginPassword = LocalApi.Setting.get(["debug", "autoLogin", "password"]);
                var _autoLoginServerID = LocalApi.Setting.get(["debug", "autoLogin", "server"]);
                if (_autoLoginUserName && _autoLoginPassword && Number.isInteger(_autoLoginServerID)) {
                    await preload.hub.login(_autoLoginUserName, _autoLoginPassword).then(function(res) {
                        Scene.Game(LocalApi, Scene, res.servers[_autoLoginServerID], res.token, res.user_key);
                    }, function(err) {
                        console.error(err);
                    });
                } else {
                    Scene.Login(LocalApi, Scene);
                }
            }
        }
    };
    var LocalApi = {};
    var Scene = {};

    return setProxy(Api);

})();
