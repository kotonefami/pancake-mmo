/* # fpatch.pancake-mmo.cfに接続しても何もないですよ。 # */

pancake.core.exposeLocalApi("Loader", function(Api) {

    var cache = {};

    const defaultSound = "data:audio/wav;base64,UklGRjgAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YRQAAAAAAAAAAAABAP7/AwD9/wIA//8BAA==";
    const defaultImage = "data:image/png;base64,VBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAADXUAAA11AFeZeUIAAAAFklEQVQImWMsiGIw1mRgMtZkOHudAQATlQMqP0gXtQAAAABJRU5ErkJggg==";

    const _toBlob = (base64) => {
        var bin = atob(base64.replace(/^.*,/, ''));
        var buffer = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) {
            buffer[i] = bin.charCodeAt(i);
        }
        return new Blob([buffer.buffer]);
    };

    // Overwrite MMD Loader
    var mmdLoaderLoader = null;
    var loadingTextureCount = {};
    var onTextureAllLoaded = {};
    const mmdLoader = new THREE.MMDLoader();
    mmdLoader.manager.getHandler = () => {
        return {
            setCrossOrigin: false,
            load: (url, onLoad, onProgress, onError) => {
                if (url.startsWith("blob:")) {
                    var pmxUrl = url.split(",")[0];
                    if (pmxUrl in loadingTextureCount) {
                        loadingTextureCount[pmxUrl]++;
                    } else {
                        loadingTextureCount[pmxUrl] = 1;
                    }
                }
                var image = new Image();
                var texture = new THREE.Texture(image);
                texture.needsUpdate = true;
                image.onload = () => {
                    onLoad(texture);

                    if (url.startsWith("blob:")) {
                        loadingTextureCount[pmxUrl]--;
                        if (loadingTextureCount[pmxUrl] === 0 && pmxUrl in onTextureAllLoaded) {
                            onTextureAllLoaded[pmxUrl]();
                        }
                    }
                };

                (async function() {
                    if (url.startsWith("data:")) {
                        image.src = url;
                    } else {
                        var extension = url.split(".").at(-1);
                        if (extension === "sph" || extension === "spa") {
                            extension = "bmp";
                        }
                        image.src = URL.createObjectURL(new Blob([await mmdLoaderLoader([url.split(",")[1]])], {type: "image/" + extension}));
                    }
                })();
                return texture;
            }
        };
    };
    mmdLoader.loader.load = function(url, onLoad, onProgress, onError) {
        fetch(url.split(",")[0]).then(res => res.arrayBuffer()).then(onLoad);
    };

    const _loadWrapper = async (content, fileLoad, theme) => {

        // TODO : font、map等、アセットからの読み込みを禁止するファイルタイプがあっても良いのでは？マップ上書きは困る。
        var result = null;
        if (content.type === "texture") {
            var image = new Image();
            var texture = new THREE.Texture(image);
            image.src = URL.createObjectURL(new Blob([await fileLoad([
                content.path
            ])], { type: "image/" + content.path.split(".").at(-1) }));
            result = await new Promise((resolve, reject) => {
                image.onload = () => {
                    texture.needsUpdate = true;
                    resolve(texture);
                };
                image.onerror = reject;
            });
        } else if (content.type === "mmd") {
            mmdLoaderLoader = fileLoad;
            var pmxUrl = "";
            result = await new Promise(async (resolve, reject) => {
                pmxUrl = URL.createObjectURL(new Blob([await fileLoad([
                    content.path
                ])], {type: "model/" + content.path.split(".").at(-1)}));
                mmdLoader.load(
                    pmxUrl + "," + content.path, resolve, (xhr) => { /*console.log((xhr.loaded / xhr.total * 100) + "% loaded");*/ }, reject
                );
            });
            await new Promise((resolve, reject) => {
                onTextureAllLoaded[pmxUrl] = resolve;
            });
            result.scale.set(0.1, 0.1, 0.1);
        } else if (content.type === "image") {
            result = URL.createObjectURL(new Blob([await fileLoad([
                content.path
            ])]), {type: "image/" + content.path.split(".").at(-1)});
        } else if (content.type === "map") {
            result = await preload.file.loadMap(content.path);
        } else if (content.type === "bgm") {
            var source = Api.Sound.getContext().createBufferSource();
            source.buffer = await (Api.Sound.getContext().decodeAudioData(await fileLoad([
                content.path,
                "sounds/bgm/0.mp3"
            ])));
            // var source = Api.Sound.getContext().createMediaElementSource(new Audio(URL.createObjectURL(new Blob([await fileLoad([
            //     content.path,
            //     "sounds/bgm/0.mp3"
            // ])]))));
            source.loop = true;
            result = source;
        } else if (content.type === "se") {
            // var source = Api.Sound.getContext().createBufferSource();
            // source.buffer = await (Api.Sound.getContext().decodeAudioData(await fileLoad([
            //     content.path
            // ])));
            var element = new Audio(URL.createObjectURL(new Blob([await fileLoad([
                content.path
            ])], {type: "audio/" + content.path.split(".").at(-1)})));
            var source = Api.Sound.getContext().createMediaElementSource(element);
            result = {source, element};
        } else if (content.type === "font") {
            result = await (new FontFace(
                content.fontName,
                await fileLoad([content.path]),
                {style: content.style, weight: content.weight}
            )).load();
            document.fonts.add(result);
        } else if (content.type === "json") {
            result = JSON.parse(await new Blob([await fileLoad([
                content.path
            ])], { type: "application/json" }).text());
            if (theme !== null) {
                result = Object.assign(JSON.parse(await new Blob([await fileLoad([
                    content.path
                ], { defaultAssetOnly: true })], { type: "application/json" }).text()), result);
            }
        } else if (content.type === "script") {
            var scriptContent = await new Blob([await fileLoad([
                content.path
            ])], {type: "text/javascript"}).text();
            result = URL.createObjectURL(new Blob(["(async function(ThemeKit){'use strict';var globalThis,self,window,document,history,location,screen,navigator,preload,pancake;\n" + scriptContent + "\n})({getUA:()=>navigator.userAgent,css:{bodyClassList:document.body.classList}});"], {type: "text/javascript"}));
        } else if (content.type === "style") {
            result = URL.createObjectURL(new Blob([await fileLoad([content.path])], {type: "text/css"}));
            var element = document.createElement("link");
            element.rel = "stylesheet";
            element.href = result;
            document.head.appendChild(element);
        } else {
            console.error("Loader: " + content.type + " は不明なファイルタイプです。");
        }
        if (result === null) {
            console.error("Loader: " + content.path + " を読み込めませんでした。");
        }
        return result;
    };
    const load = async (content, theme = null, enableCache = true) => {
        async function _loadOnce(content_) {
            if (enableCache && content_.name in cache) {
                return cache[content_.name];
            }
            var result = await _loadWrapper(content_, async (paths, option = {}) => {
                console.debug("Loading Asset:", paths.join(", "));
                var options = Object.assign({
                    defaultAssetOnly: false
                }, option);
                for (var path of paths) {
                    if (options.defaultAssetOnly) {
                        try {
                            return await preload.file.loadAssetBuffer(path);
                        } catch {
                            continue;
                        }
                    } else {
                        try {
                            if (theme === null) throw new Error();
                            return await preload.file.loadThemeBuffer(theme, path);
                        } catch {
                            try {
                                return await preload.file.loadAssetBuffer(path);
                            } catch {
                                continue;
                            }
                        }
                    }
                }
            }, theme);
            if (enableCache) {
                cache[content_.name] = result;
            }
            return result;
        }

        if (Array.isArray(content)) {
            return await Promise.all(content.map(content => _loadOnce(Object.assign(content))));
        } else {
            return await _loadOnce(content);
        }
    };
    const unload = (name) => {
        cache[name] = null;
        delete cache[name];
    };
    const exist = (name) => name in cache;
    const get = (name) => cache[name];

    return {
        load: load,
        unload: unload,
        get: get,
        exist: exist,
        cache: cache
    };

});
