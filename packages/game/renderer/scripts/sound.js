/* # BGMがメモリを食わないの気持ちよすぎだろ！ # */

pancake.core.exposeLocalApi("Sound", function(Api) {

    var playingBgmId = null;
    var audioContext = new AudioContext();
    var masterGainNode = audioContext.createGain();
    var bgmGainNode = audioContext.createGain();
    var seGainNode = audioContext.createGain();
    var bgmSource = null;

    var seConnectedTable = {};
    var loadAnimationInterval = null;
    var bgmInfoHideTimeout = null;

    masterGainNode.connect(audioContext.destination);
    bgmGainNode.connect(masterGainNode);
    seGainNode.connect(masterGainNode);

    const defineElement = (element) => {
        element.addEventListener("click", function() {
            if (!element.dataset.soundNone) {
                playSe("click");
            }
        }, false);
    };
    const refreshSetting = () => {
        masterGainNode.gain.value = Api.Setting.get(["masterVolume"], 1.0);
        bgmGainNode.gain.value = Api.Setting.get(["bgmVolume"], 0.5);
        seGainNode.gain.value = Api.Setting.get(["seVolume"], 1.0);
    };
    const playBgm = async (bgmId = 0, showCredit = true) => {
        if (playingBgmId === bgmId) {
            return;
        }

        if (bgmId !== 0xff) {
            playingBgmId = bgmId;

            refreshSetting();

            if (bgmInfoHideTimeout) {
                clearTimeout(bgmInfoHideTimeout);
                bgmInfoHideTimeout = null;
            }
            if (loadAnimationInterval) {
                clearInterval(loadAnimationInterval);
                loadAnimationInterval = null;
            }

            const metaDatas = Api.Loader.get("sounds/bgm/meta");
            var metaData = (bgmId.toString() in metaDatas ? Object.assign(Object.assign({}, metaDatas.default), metaDatas[bgmId.toString()]) : metaDatas.default);
            if (showCredit) {
                document.querySelector("bgminfo").querySelector("p.title").textContent = metaData.name;
                console.debug("Playing", metaData);
                if ("artist" in metaData) {
                    document.querySelector("bgminfo").querySelector("p.artist").innerHTML = ("arrange_from" in metaData || "midi_artist" in metaData ? "Arranged by " : "") + metaData.artist.name + ("midi_artist" in metaData && "url" in metaData.midi_artist ? ` <a href="${metaData.artist.url}">${metaData.artist.url}</a>` : "");
                } else {
                    document.querySelector("bgminfo").querySelector("p.artist").innerHTML = "";
                }
                if ("vocal" in metaData) {
                    document.querySelector("bgminfo").querySelector("p.vocal").innerHTML = "Vocal: " + metaData.vocal;
                } else {
                    document.querySelector("bgminfo").querySelector("p.vocal").innerHTML = "";
                }
                if ("midi_artist" in metaData) {
                    document.querySelector("bgminfo").querySelector("p.midi_artist").innerHTML = "MIDI by " + metaData.midi_artist.name + ("midi_artist" in metaData && "url" in metaData.midi_artist ? ` <a href="${metaData.midi_artist.url}">${metaData.midi_artist.url}</a>` : "");
                } else {
                    document.querySelector("bgminfo").querySelector("p.midi_artist").innerHTML = "";
                }
                if ("arrange_from" in metaData) {
                    document.querySelector("bgminfo").querySelector("p.arrange_from").innerHTML = "Arrange from " + metaData.arrange_from;
                } else {
                    document.querySelector("bgminfo").querySelector("p.arrange_from").innerHTML = "";
                }

                document.querySelector("bgminfo").classList.add("show");
            }

            if (bgmSource !== null) {
                stopBgm();
            }

            var loadAnimationChars = ["⠙", "⠸", "⠴", "⠦", "⠇", "⠋"];
            var loadAnimationIndex = 0;
            loadAnimationInterval = setInterval(() => {
                pancake.debug.setText("BGM", `<span style="color: red; font-family: system-ui;">${loadAnimationChars[loadAnimationIndex]}</span> ${metaData.name}（${bgmId}）`);
                loadAnimationIndex++;
                if (loadAnimationIndex === loadAnimationChars.length) loadAnimationIndex = 0;
            }, 100);
            bgmSource = await Api.Loader.load({"name": `sounds/bgm/${bgmId}`, "type": "bgm", "path": `sounds/bgm/${bgmId}.mp3`}, Api.Theme.getId(), false);
            if (playingBgmId === bgmId) {
                bgmSource.connect(bgmGainNode);
                bgmSource.start();

                pancake.debug.setText("BGM", `${metaData.name}（${bgmId}）`);
                clearInterval(loadAnimationInterval);
                bgmInfoHideTimeout = setTimeout(() => {
                    document.querySelector("bgminfo").classList.remove("show");
                }, 2000);
            }
        } else {
            pancake.debug.setText("BGM", bgmId);
        }
    };
    const playSe = (seId) => {
        if (Api.Loader.exist("sounds/se/" + seId)) {
            var se = Api.Loader.get("sounds/se/" + seId);
            if (!seConnectedTable[seId]) {
                se.source.connect(seGainNode);
                seConnectedTable[seId] = true;
            }
            se.element.pause();
            se.element.currentTime = 0;
            se.element.play();
        }
    };
    const stopBgm = () => {
        bgmSource.stop();
        bgmSource.disconnect();
        bgmSource = null;
        gc();
    };
    const getContext = () => {
        return audioContext;
    };

    return {
        defineElement: defineElement,
        refreshSetting: refreshSetting,
        playBgm: playBgm,
        playSe: playSe,
        getContext: getContext
    }

}, {
    exposeOnDebug: true
});
