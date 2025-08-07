pancake.core.exposeLocalApi("Window", function(Api) {

    var zIndexWindowList = [];

    function dragDefine(element = null) {
        var dragging = false;
        var draggingObjX = 0;
        var draggingObjY = 0;
        function click(e) {
            dragging = false;
        }
        function down(e) {
            if (e.button === 0 && (e.target.classList.contains("title") || e.target.classList.contains("footer"))) {
                dragging = true;
                document.body.addEventListener("mousemove", move, {passive: true});
                document.body.addEventListener("touchmove", move, {passive: true});

                zIndexWindowList = zIndexWindowList.filter(win => win !== e.target.parentElement);
                zIndexWindowList.push(e.target.parentElement);
                setTimeout(() => {
                    for (let i = 0; i < zIndexWindowList.length; i++) {
                        zIndexWindowList[i].style.zIndex = 100 + i;
                    }
                }, 125);
            }
        }
        function move(e) {
            if (dragging) {
                if (!element.classList.contains("drag")) {
                    draggingObjX = e.pageX - element.offsetLeft;
                    draggingObjY = e.pageY - element.offsetTop;
                    element.classList.add("drag");
                }
                var drag = document.getElementsByClassName("drag")[0];
                if (drag) {
                    drag.style.top = e.pageY - draggingObjY + "px";
                    drag.style.left = e.pageX - draggingObjX + "px";
                }
                document.body.addEventListener("mouseup", up, {passive: true});
                document.body.addEventListener("mouseleave", up, {passive: true});
                document.body.addEventListener("touchend", up, {passive: true});
                document.body.addEventListener("touchleave", up, {passive: true});
            }
        }
        function up(e) {
            if (e.button === 0) {
                dragging = false;
                document.body.removeEventListener("mousemove", move, {passive: true});
                document.body.removeEventListener("mouseup", up, {passive: true});
                document.body.removeEventListener("touchmove", move, {passive: true});
                document.body.removeEventListener("touchend", up, {passive: true});
                if (document.getElementsByClassName("drag")[0]) {
                    document.getElementsByClassName("drag")[0].classList.remove("drag");
                }
            }
        }
        element.addEventListener("mousedown", down, {passive: true});
        element.addEventListener("touchstart", down, {passive: true});
        element.addEventListener("click", click, {passive: true});
    }

    return {
        createWindow: function() {
            var windowDiv = document.createElement("window");

            var titleDiv = document.createElement("div");
            titleDiv.classList.add("title");
            windowDiv.appendChild(titleDiv);

            var contentDiv = document.createElement("div");
            contentDiv.classList.add("content");
            windowDiv.appendChild(contentDiv);

            var footerDiv = document.createElement("div");
            footerDiv.classList.add("footer");
            windowDiv.appendChild(footerDiv);

            document.body.insertBefore(windowDiv, Api.Cursor.cursorElement);
            zIndexWindowList.push(windowDiv);

            return {
                window: windowDiv,
                title: titleDiv,
                content: contentDiv,
                footer: footerDiv,
                draggable: true,
                setCenterPos: function(x, y) {
                    windowDiv.style.left = "calc(" + x + " - " + windowDiv.clientWidth / 2 + "px)";
                    windowDiv.style.top = "calc(" + y + " - " + windowDiv.clientHeight / 2 + "px)";
                },
                define: function() {
                    if (this.draggable) dragDefine(windowDiv);
                    for (var button of windowDiv.getElementsByTagName("button")) {
                        Api.Cursor.defineElement(button);
                        Api.Sound.defineElement(button);
                    }
                },
                remove: function() {
                    windowDiv.remove();
                    zIndexWindowList = zIndexWindowList.filter(win => win !== windowDiv);
                    Api.Cursor.onPoint = false;
                    Api.Cursor.refreshImage();
                },
                hide: function() {
                    if (!windowDiv.hasAttribute("hide")) {
                        windowDiv.toggleAttribute("hide");
                    }
                },
                show: function() {
                    if (windowDiv.hasAttribute("hide")) {
                        windowDiv.toggleAttribute("hide");
                    }
                }
            };
        },
        createConfirmWindow: async function(title, contentElement) {
            return new Promise((resolve, reject) => {
                var window_ = Api.Window.createWindow();
                window_.window.setAttribute("type", "confirm");
                window_.title.textContent = title;
                window_.content.appendChild(contentElement);

                var okButton = document.createElement("button");
                okButton.textContent = Api.Locale.get("button.ok");
                okButton.onclick = () => {
                    window_.remove();
                    resolve(true);
                };
                var cancelButton = document.createElement("button");
                cancelButton.textContent = Api.Locale.get("button.cancel");
                cancelButton.onclick = () => {
                    window_.remove();
                    resolve(false);
                };
                window_.footer.appendChild(cancelButton);
                window_.footer.appendChild(okButton);

                window_.setCenterPos("50%", "50%");
                window_.define();
            });
        },
        createLoadingWindow: function() {
            var window_ = Api.Window.createWindow();
            window_.window.setAttribute("type", "loading");
            window_.title.textContent = Api.Locale.get("window.loading.title");
            window_.content.appendChild(Api.Locale.getAsDom("window.loading.message"));
            window_.setCenterPos("50%", "70%");
            window_.define();

            return window_;
        },
        createErrorWindow: function(reasonElement, after = null) {
            var window_ = Api.Window.createWindow();
            window_.window.setAttribute("type", "error");
            window_.window.style.width = "400px";
            window_.title.textContent = Api.Locale.get("window.error.title");
            window_.content.appendChild(reasonElement);

            var buttonElement = document.createElement("button");
            if (after) {
                buttonElement.textContent = Api.Locale.get("button.ok");
                buttonElement.addEventListener('click', function() {
                    window_.remove();
                    after();
                }, false);
            } else {
                buttonElement.textContent = Api.Locale.get("button.exit");
                buttonElement.addEventListener('click', function() {
                    window.close();
                }, false);
            }
            window_.footer.appendChild(buttonElement);

            window_.setCenterPos("50%", "70%");
            window_.define();

            return window_;
        },
        setProgress: function(val) {
            document.querySelector(".mask_ui .progress div").style.width = val + "%";
            document.querySelector(".mask_ui .progress span").textContent = val + "%";
        }
    }
});
