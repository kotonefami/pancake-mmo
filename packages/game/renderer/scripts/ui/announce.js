pancake.core.exposeLocalApi("Announce", function(Api) {

    var element = null;
    var timeout = 0;
    var interval = null;

    const show = (content, timeout = 30) => {
        timeout = timeout;
        if (element == null) {
            element = document.createElement("div");
            element.classList = ["notify-window"];
            element.appendChild(document.createTextNode(content));
            document.body.appendChild(element);
        } else {
            element.appendChild(document.createElement("br"));
            element.appendChild(document.createTextNode(content));
            document.body.appendChild(element);
        }

        if (interval == null) {
            interval = setInterval(() => {
                timeout--;
                if (timeout === 0) {
                    hide();
                }
            }, 1000);
        }
    };
    const hide = () => {
        element.remove();
        element = null;
        clearInterval(interval);
        interval = null;
    };

    return {
        show: show,
        hide: hide
    };

}, {
    exposeOnDebug: true
});
