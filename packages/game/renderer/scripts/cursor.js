pancake.core.exposeLocalApi("Cursor", function(Api) {

    const CursorType = {
        Normal: 0,
        Point: 1,
        Rotate: 2
    };
    var cursorElement = document.createElement("cursor");
    var cursorImageElement = new Image();
    var clicking = false;
    var cursorType = CursorType.Normal;

    cursorElement.appendChild(cursorImageElement);

    const refreshImage = () => {
        if (cursorType == CursorType.Normal) {
            // 移動してsrcを設定してgifが最初からになるのを防ぐため
            if (cursorImageElement.src !== Api.Loader.get("textures/cursor/normal")) {
                cursorImageElement.src = Api.Loader.get("textures/cursor/normal");
            }
        } else if (cursorType == CursorType.Point) {
            if (clicking) {
                cursorImageElement.src = Api.Loader.get("textures/cursor/point_click");
            } else {
                cursorImageElement.src = Api.Loader.get("textures/cursor/point");
            }
        } else if (cursorType == CursorType.Rotate) {
            cursorImageElement.src = Api.Loader.get("textures/cursor/rotate");
        } else {
            cursorImageElement.src = Api.Loader.get("textures/cursor/normal");
        }
    };
    const defineElement = (element) => {
        if (element.tagName == "BUTTON") {
            element.addEventListener('mouseover', () => {
                if (cursorType == CursorType.Normal) {
                    cursorType = CursorType.Point;
                }
                refreshImage();
            }, false);
            element.addEventListener('mouseleave', () => {
                if (cursorType == CursorType.Point) {
                    cursorType = CursorType.Normal;
                }
                refreshImage();
            }, false);
            element.addEventListener('mouseup', () => {
                if (cursorType == CursorType.Point) {
                    cursorType = CursorType.Normal;
                }
                refreshImage();
            }, false);
        }
    };
    const setCursor = (type) => {
        cursorType = type;
    }
    const init = () => {
        document.body.addEventListener('load', e => {
            cursorElement.style.top = e.pageY + "px";
            cursorElement.style.left = e.pageX + "px";
        });
        document.body.addEventListener('mousemove', e => {
            cursorElement.style.top = e.pageY + "px";
            cursorElement.style.left = e.pageX + "px";
            refreshImage();
        });
        document.body.addEventListener('mousedown', () => {
            clicking = true;
            refreshImage();
        }, false);
        document.body.addEventListener('mouseup', () => {
            clicking = false;
            refreshImage();
        }, false);
        document.body.insertBefore(cursorElement, document.querySelector("#ui"));
    };

    return {
        CursorType: CursorType,
        cursorElement: cursorElement,
        refreshImage: refreshImage,
        defineElement: defineElement,
        setCursor: setCursor,
        init: init
    };

});
