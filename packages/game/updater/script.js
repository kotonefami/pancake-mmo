window.onload = async () => {
    document.querySelector("iframe").src = "https://hub.pancake-mmo.cf:7900/updates/log";

    document.querySelector("#start").onclick = preload.relaunchApp;
    document.querySelector("#quit").onclick = preload.quitApp;

    var updateInfo = preload.getUpdates();
    console.log(updateInfo);

    var psbId = preload.startPowerSaveBlocker("prevent-app-suspension");

    const updateFilesArray = Object.entries(updateInfo.files);
    for (let i = 0; i < updateFilesArray.length; i++) {
        const localFileName = updateFilesDict[i][0];
        const remoteFileData = updateFilesDict[i][1];
        try {
            await preload.getUpdate({
                remoteFile: remoteFileData.remote,
                localFile: localFileName,
                progress: (recieved, total) => {
                    const p = Math.floor((1 / updateFilesArray.length * i + recieved / total) * 1000) / 10;
                    document.querySelector("div.progress_foreground").style.width = `${p}%`;
                    document.querySelector("p.progress_text").textContent = `${localFileName} - ${recieved} / ${total} - ${p}%`;
                    preload.setProgress(p);
                }
            });
        } catch (e) {
            document.querySelector("div.progress_foreground").style.backgroundColor = "#ff3333";
            if (e.code === "HTTP_ERROR") {
                document.querySelector("p.progress_text").textContent = `エラー: HTTP ${e.status} ${remoteFileData.remote}`;
                throw new Error(`HTTP ${e.status} : ${remoteFileData.remote}`);
            } else {
                console.error(e);
                document.querySelector("p.progress_text").textContent = `エラー: ${e.error.toString().replace(/^Error: /g, "")}`;
                throw e.error;
            }
        }
    }

    document.querySelector("div.progress").style.display = "none";

    preload.stopPowerSaveBlocker(psbId);
};