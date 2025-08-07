(async function() {
    await pancake.core.loadFonts();

    var credit = JSON.parse(await preload.windows.about.getCredit());
    var iconUrl = URL.createObjectURL(new Blob([await preload.windows.about.getIcon()]));
    var audio = new Audio(URL.createObjectURL(new Blob([await preload.windows.about.loadBgm()])));
    audio.load();

    var creditElement = document.querySelector("#credit");
    for (var line of credit) {
        if (typeof line === "string") {
            var p = document.createElement("p");
            p.textContent = line;
            creditElement.appendChild(p);
        } else {
            var obj = null;
            if ("type" in line) {
                if (line.type === "image") {
                    var p = document.createElement("p");
                    var img = new Image();
                    img.src = URL.createObjectURL(new Blob([await preload.windows.about.getAsset(line.src)]));
                    await new Promise((resolve, reject) => {
                        img.onload = resolve;
                    });
                    p.appendChild(img);
                    creditElement.appendChild(p);
                    obj = img;
                } else if (line.type === "link") {
                    var p = document.createElement("p");
                    var a = document.createElement("a");
                    a.href = line.href;
                    a.textContent = line.text;
                    p.appendChild(a);
                    obj = p;
                    creditElement.appendChild(p);
                }
            } else {
                var p = document.createElement("p");
                p.textContent = line.text;
                obj = p;
                creditElement.appendChild(p);
            }
            if ("size" in line) obj.style.fontSize = line.size;
            if ("weight" in line) obj.style.fontWeight = line.weight;
            if ("width" in line) obj.style.width = line.width;
            if ("height" in line) obj.style.height = line.height;
            if ("marginTop" in line) obj.style.marginTop = line.marginTop;
            if ("marginLeft" in line) obj.style.marginLeft = line.marginLeft;
            if ("marginRight" in line) obj.style.marginRight = line.marginRight;
            if ("marginBottom" in line) obj.style.marginBottom = line.marginBottom;
        }
    }

    var creditHeight = creditElement.getBoundingClientRect().height;
    creditElement.style.top = window.innerHeight + "px";
    var requiredMovementY = window.innerHeight + creditHeight;

    document.querySelector("#icon").src = iconUrl;
    document.querySelector("#icon").onload = (event) => {
        document.querySelector("#icon").classList.add("loaded");
        document.querySelector("#credit").classList.add("loaded");
    };

    audio.play();
    audio.addEventListener("timeupdate", (event) => {
        var duration = event.target.duration;
        // duration = 20;
        if (audio.currentTime > duration) {
            creditElement.style.display = "none";
        } else {
            if (!isNaN(duration)) {
                var scale = audio.currentTime / duration;
                creditElement.style.top = window.innerHeight - (requiredMovementY * scale) + "px";
            }
        }
    });

    navigator.mediaSession.metadata = new MediaMetadata({
        title: "Pancake クレジット",
        artist: "Kotone Fami",
        album: "Pancake Soundtrack",
        artwork: [{src: iconUrl, sizes: "128x128", type: "image/png"}]
    });
    navigator.mediaSession.setActionHandler("seekto", (seekInfo) => {
        audio.currentTime = seekInfo.seekTime;
    });
    navigator.mediaSession.setActionHandler("play", () => {
        audio.play();
    });
    navigator.mediaSession.setActionHandler("pause", () => {
        audio.pause();
    });
    navigator.mediaSession.setActionHandler("stop", () => {
        audio.pause();
        audio.currentTime = 0;
    });
})();
