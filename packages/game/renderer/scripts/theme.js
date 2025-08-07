/* # 人類は、プロンテラの音楽に勝てない。たぶん。 # */

pancake.core.exposeLocalApi("Theme", function(Api) {

    var events = {
        "login-init": {},
        "game-init": {}
    };
    var selectingTheme = 0;

    const getId = () => {
        return selectingTheme;
    };
    const use = (themeId) => {
        Api.Setting.set(["theme"], themeId);
    };
    const emit = (eventId) => {
        // var themeMethod = events[eventId][availableThemes[selectingTheme].id];
        // if (themeMethod) themeMethod();
    };
    const on = (thmeId, eventId, func) => {
        // events[eventId][thmeId] = func;
    };
    const init = async () => {
        selectingTheme = Api.Setting.get(["theme"], "default");
        if (selectingTheme === "default") return;
        var manifest = JSON.parse(await preload.file.loadThemeString(selectingTheme, "manifest.json"));
        if (manifest.manifest_version === 1) {
            var loadPromises = [];
            var loadManifest = [];
            if ("locale_file" in manifest) {
                loadPromises.push(async () => {
                    Api.Locale.set(await Api.Loader.load({"name": "theme/" + selectingTheme + "/locale", "type": "json", "path": manifest.locale_file}, selectingTheme));
                });
            }
            if ("scripts" in manifest) {
                for (var scriptPath of manifest.scripts) {
                    loadPromises.push(((passContent) => {
                        var localContent = passContent;
                        return async () => {
                            var element = document.createElement("script");
                            element.src = await Api.Loader.load({"name": "theme/" + selectingTheme + "/scripts/" + localContent, "type": "script", "path": localContent}, selectingTheme);
                            document.head.appendChild(element);
                        };
                    })(scriptPath));
                }
            }
            if ("styles" in manifest) {
                for (var stylePath of manifest.styles) {
                    loadManifest.push({"name": "theme/" + selectingTheme + "/styles/" + stylePath, "type": "style", "path": stylePath});
                }
            }
            if ("fonts" in manifest) {
                for (var font of manifest.fonts) {
                    loadManifest.push({"name": "theme/" + selectingTheme + "/fonts/" + font.name, "type": "font", "path": font.path, "fontName": font.name, "style": font.style, "weight": font.weight});
                }
            }

            loadPromises.push(async () => {
                await Api.Loader.load(loadManifest, selectingTheme);
            });
            await Promise.all(loadPromises.map(func => {
                return new Promise(async (resolve, reject) => {
                    resolve(await func());
                });
            }));
        }
    };

    return {
        getId: getId,
        use: use,
        emit: emit,
        on: on,
        init: init
    };

}, {
    exposeOnDebug: true
});
