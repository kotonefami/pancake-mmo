console.log("Loading libraries...");

const fs = require("fs-extra");
const builder = require("electron-builder");
const asar = require("asar");
const glob = require("glob");
const Obfuscator = require('javascript-obfuscator');

(async function() {

    console.log("Copying files...");

    var obfuscateResultFiles = [];

    try {
        await fs.mkdir("tmp");
    } catch {
        await fs.remove("tmp");
        await fs.mkdir("tmp");
    }

    async function getGlob(path, options = {}) {
        return new Promise((resolve, reject) => {
            glob(path, options, (e, files) => {
                if (e) reject(e);
                resolve(files);
            });
        });
    }

    await fs.copy("app.js", "tmp/app.js");
    await fs.copy("package.json", "tmp/package.json");
    await fs.copy("package-lock.json", "tmp/package-lock.json");
    await fs.ensureSymlink("node_modules", "tmp/node_modules");
    await fs.copy("renderer", "tmp/renderer");
    await fs.copy("updater", "tmp/updater");
    await fs.copy("libraries", "tmp/libraries");

    process.chdir("tmp");

    for (var file of await getGlob("**/.DS_Store")) {
        await fs.remove(file);
    }

    var obfuscateFiles = (await getGlob("**/*.js")).map(file => {
        return {"path": file, "renameGlobals": (file === "app.js")};
    });
    // var obfuscateFiles = [];
    obfuscateFiles = obfuscateFiles.filter(file => {
        return ((startList) => startList.map(startList => file.path.startsWith(startList)).every(value => value === false))([
            "node_modules",
            "renderer/libraries/"
        ]);
    });

    var appInfo = JSON.parse(await fs.readFile("package.json"));
    var rendererInfo = JSON.parse(await fs.readFile("renderer/info.json"));
    var versionCode = "release";
    if (rendererInfo.version.includes("alpha")) {
        versionCode = "alpha";
    } else if (rendererInfo.version.includes("beta")) {
        versionCode = "beta";
    }

    console.log("Obfuscating...");

    for (var file of obfuscateFiles) {
        var fileContent = (await fs.readFile(file.path)).toString();

        // ビルド済みフラグを立てる
        fileContent = fileContent.replace("const isBuildVersion = false;", "const isBuildVersion = true;");
        // Tips等コメントを挿入
        var tipsRegex = /\/\*\s?#\s?(\S*)\s?#\s?\*\//g.exec(fileContent);
        var tipsComment = `/*\n\n${(tipsRegex !== null ? `『${tipsRegex[1]}』\n\n` : "")}${appInfo.name}\n© 2021-${new Date().getFullYear()} ${appInfo.author.name}\n\nこのソースコードは著作権法により複製・改変が禁止されています。\n\n…ですが\nどうしても進みたいなら\n進んで宝を掴みとるがいい!!\nどうせここに来る奴なんて\n頭がおかしいプログラマーくらいしかいないしね!\n\n*/\n`;

        await fs.writeFile(file.path, tipsComment + Obfuscator.obfuscate(fileContent, {
            compact: true,
            identifierNamesGenerator: "hexadecimal",
            rotateStringArray: true,
            stringArray: true,
            stringArrayThreshold: 0.75,
            unicodeEscapeSequence: false,
            renameGlobals: ("renameGlobals" in file && file.renameGlobals === true)
        }).getObfuscatedCode());
        obfuscateResultFiles.push(file.path);

        console.log("Obfuscated " + file.path);
    }

    if (!process.argv.includes("--obfuscate-only")) {
        var targets = null;
        var targetArgIndex = -1;
        var platform = "";
        for (var i = 0; i < process.argv.length; i++) {
            if (process.argv[i].startsWith("--platform=")) {
                targetArgIndex = i;
                break;
            }
        }
        if (targetArgIndex !== -1) {
            platform = process.argv[targetArgIndex].replace("--platform=", "");
            targets = builder.Platform[platform.toUpperCase()].createTarget();
        } else {
            platform = "Mac (Default)";
            targets = builder.Platform.MAC.createTarget();
        }

        console.log(`Building for ${platform}...`);

        await builder.build({
            targets: targets,
            config: {
                extraMetadata: {
                    main: "app.js"
                },
                // extraResources: [
                //   { // resource配下のフォルダをビルドしたアプリケーションのContentsフォルダに移動。＝asarの外に出される
                //     "from": "resources",
                //     "to": "",
                //     "filter": ["**/*"]
                //   }
                // ],
                appId: appInfo.appId,
                files: [
                    "!**/*",
                    "**/node_modules/**/*",
                    "!**/node_modules/*/{CHANGELOG.md,README.md,README,readme.md,readme}",
                    "!**/node_modules/*/{test,__tests__,tests,powered-test,example,examples}",
                    "!**/node_modules/*.d.ts",
                    "!**/node_modules/.bin",
                    "*.js",
                    "libraries/**/*",
                    "updater/**/*"
                ],
                directories: {
                    output: "../build"
                },
                win: {
                    target: (process.argv.includes("--dir") ? "dir" : "nsis"),
                    icon: "../assets/main/textures/misc/icon-" + versionCode + ".png"
                },
                mac: {
                    target: (process.argv.includes("--dir") ? "dir" : "dmg"),
                    icon: "../assets/main/textures/misc/icon-" + versionCode + ".png"
                }
            }
        });

        process.chdir("../");

        console.log("Packaging Assets/main.asar");
        await asar.createPackage("assets/main/", "main.asar");
        await fs.rename("main.asar", "build/main.asar");

        console.log("Packaging renderer.asar");
        await asar.createPackage("tmp/renderer/", "renderer.asar");
        await fs.rename("renderer.asar", "build/renderer.asar");

        console.log("Packaging updater.asar");
        await asar.createPackage("tmp/updater/", "updater.asar");
        await fs.rename("updater.asar", "build/updater.asar");

        await fs.remove("tmp");
    }

})();
