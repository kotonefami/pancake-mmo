pancake.core.exposeLocalApi("Mask", function(Api) {

    var element = null;

    const show = async (duration = 500) => {
        return new Promise((resolve, reject) => {
            if (element == null) {
                element = document.createElement("mask");
                document.body.insertBefore(element, Api.Cursor.cursorElement.nextSibling);
                if (duration == 0) {
                    element.classList.add("block", "show");
                } else {
                    element.classList.add("block");
                }
                setTimeout(() => {
                    element.classList.add("show");
                    setTimeout(function() {
                        document.getElementsByClassName("mask_ui")[0].classList.add("show");
                        resolve();
                    }, duration);
                }, 50);
            } else {
                resolve();
            }
        });
    };
    const hide = async (duration = 500) => {
        return new Promise((resolve, reject) => {
            document.getElementsByClassName("mask_ui")[0].classList.remove("show");
            if (element) {
                element.classList.remove("show");
                setTimeout(() => {
                    element.remove();
                    element = null;
                    resolve();
                }, duration);
            } else {
                resolve();
            }
        });
    };

    return {
        show: show,
        hide: hide
    }
});
