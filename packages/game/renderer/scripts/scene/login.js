(function() {

    var copyrightElement = null;
    copyrightElement = document.createElement("span");
    copyrightElement.classList = ["login_copyright"];

    pancake.core.exposeScene("Login", async function(Api, Scene) {
        document.body.classList = ["scene-login"];

        var loadingWindow = null;
        initLoginWindow();

        Api.Theme.emit("login-init");
        
        var info = await preload.getInfo();
        copyrightElement.textContent = info.details.renderer.login.copyright;
        document.body.prepend(copyrightElement);
        document.body.style.backgroundImage = "url(" + await Api.Loader.load({"name": "textures/misc/title-screen", "type": "image", "path": info.details.renderer.login.background}) + ")";
        Api.Sound.playBgm(info.details.renderer.login.bgm);

        Api.Mask.hide();

        function escape(str) {
            return str.replaceAll(";", "").replaceAll(":", "").replaceAll(",", "");
        }

        function initServerSelect(res) {
            if (res === null) return;

            var serviceSelectWindow = Api.Window.createWindow();
            serviceSelectWindow.window.setAttribute("type", "serverSelect");
            serviceSelectWindow.title.textContent = Api.Locale.get("window.serverSelect.title");
            var formElement = document.createElement("form");
            serviceSelectWindow.content.appendChild(formElement);

            var buttonExitElement = document.createElement("button");
            buttonExitElement.textContent = Api.Locale.get("button.exit");
            buttonExitElement.dataset.soundNone = "true";
            buttonExitElement.addEventListener('click', function() {
                window.close();
            }, false);
            serviceSelectWindow.footer.appendChild(buttonExitElement);

            var buttonOkElement = document.createElement("button");
            buttonOkElement.textContent = Api.Locale.get("button.ok");
            buttonOkElement.addEventListener('click', async function() {
                copyrightElement.remove();
                Scene.Game(Api, Scene, res.servers[document.forms[0].serverSelect.value], res.token, res.user_key);
                serviceSelectWindow.remove();
            }, false);
            serviceSelectWindow.footer.appendChild(buttonOkElement);

            serviceSelectWindow.setCenterPos("50%", "70%");
            serviceSelectWindow.define();

            for (var i = 0; i < res.servers.length; i++) {
                var name = res.servers[i].name.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;").replaceAll("'", "&#039;");
                formElement.innerHTML += '<input type="radio" id="login_server-select_' + name + '" name="serverSelect" value="' + i + '"><label for="login_server-select_' + name + '">' + name + '</label>';
            }

            if (loadingWindow) {
                loadingWindow.remove();
                loadingWindow = null;
            }
        }
        function initRegisterWindow() {
            var registerWindow = Api.Window.createWindow();
            registerWindow.window.setAttribute("type", "register");
            registerWindow.title.textContent = Api.Locale.get("window.accountRegister.title");

            var usernameElement = document.createElement("div");
            var usernameLabelElement = document.createElement("label");
            usernameElement.appendChild(usernameLabelElement);
            usernameLabelElement.textContent = Api.Locale.get("window.accountLogin.username");
            var usernameTextElement = document.createElement("input");
            usernameTextElement.setAttribute("type", "text");
            usernameTextElement.spellcheck = false;
            usernameElement.appendChild(usernameTextElement);
            registerWindow.content.appendChild(usernameElement);

            var passwordElement = document.createElement("div");
            var passwordLabelElement = document.createElement("label");
            passwordElement.appendChild(passwordLabelElement);
            passwordLabelElement.textContent = Api.Locale.get("window.accountLogin.password");
            var passwordTextElement = document.createElement("input");
            passwordTextElement.setAttribute("type", "password");
            passwordTextElement.spellcheck = false;
            passwordElement.appendChild(passwordTextElement);
            registerWindow.content.appendChild(passwordElement);

            var buttonExitElement = document.createElement("button");
            buttonExitElement.textContent = Api.Locale.get("button.exit");
            buttonExitElement.dataset.soundNone = "true";
            buttonExitElement.addEventListener('click', function() {
              window.close();
            }, false);
            registerWindow.footer.appendChild(buttonExitElement);

            var buttonOkElement = document.createElement("button");
            buttonOkElement.textContent = Api.Locale.get("button.ok");
            buttonOkElement.addEventListener('click', async function() {
                loadingWindow = Api.Window.createLoadingWindow();
                var username = escape(usernameTextElement.value);
                var password = escape(passwordTextElement.value);
                registerWindow.remove();
                try {
                    initServerSelect(await preload.hub.register(username, password));
                } catch (e) {
                    if (loadingWindow) {
                        loadingWindow.remove();
                        loadingWindow = null;
                    }
                    if (e.error === undefined || e.error === null) {
                        console.error(Api.Locale.get(e.string));
                        Api.Window.createErrorWindow(Api.Locale.getAsDom(e.string), (e.retryable ? () => { Scene.Login(Api, Scene); } : null));
                    } else {
                        console.error(e.error);
                        Api.Window.createErrorWindow(Api.Locale.getAsDom(e.string, [e.error.toString()]), (e.retryable ? () => { Scene.Login(Api, Scene); } : null));
                    }
                }
            }, false);
            registerWindow.footer.appendChild(buttonOkElement);

            var buttonLoginElement = document.createElement("button");
            buttonLoginElement.style.float = "left";
            buttonLoginElement.textContent = Api.Locale.get("window.accountRegister.login");
            buttonLoginElement.addEventListener('click', function() {
              registerWindow.remove();
              initLoginWindow();
            }, false);
            registerWindow.footer.appendChild(buttonLoginElement);

            registerWindow.setCenterPos("50%", "70%");
            registerWindow.define();

            if (loadingWindow) {
                loadingWindow.remove();
                loadingWindow = null;
            }
        }
        function initLoginWindow() {
            var loginWindow = Api.Window.createWindow();
            loginWindow.window.setAttribute("type", "login");
            loginWindow.title.textContent = Api.Locale.get("window.accountLogin.title");

            var usernameElement = document.createElement("div");
            var usernameLabelElement = document.createElement("label");
            usernameElement.appendChild(usernameLabelElement);
            usernameLabelElement.textContent = Api.Locale.get("window.accountLogin.username");
            var usernameTextElement = document.createElement("input");
            usernameTextElement.setAttribute("type", "text");
            usernameTextElement.spellcheck = false;
            usernameTextElement.value = Api.Setting.get(["userName"], "");
            usernameElement.appendChild(usernameTextElement);
            loginWindow.content.appendChild(usernameElement);

            var passwordElement = document.createElement("div");
            var passwordLabelElement = document.createElement("label");
            passwordElement.appendChild(passwordLabelElement);
            passwordLabelElement.textContent = Api.Locale.get("window.accountLogin.password");
            var passwordTextElement = document.createElement("input");
            passwordTextElement.setAttribute("type", "password");
            passwordTextElement.spellcheck = false;
            passwordElement.appendChild(passwordTextElement);
            loginWindow.content.appendChild(passwordElement);

            var buttonExitElement = document.createElement("button");
            buttonExitElement.textContent = Api.Locale.get("button.exit");
            buttonExitElement.dataset.soundNone = "true";
            buttonExitElement.addEventListener('click', () => {
              window.close();
            }, false);
            loginWindow.footer.appendChild(buttonExitElement);

            var buttonOkElement = document.createElement("button");
            buttonOkElement.textContent = Api.Locale.get("button.ok");
            buttonOkElement.addEventListener('click', async () => {
                loadingWindow = Api.Window.createLoadingWindow();
                var username = escape(usernameTextElement.value);
                var password = escape(passwordTextElement.value);
                loginWindow.remove();
                try {
                    initServerSelect(await preload.hub.login(username, password));
                } catch (e) {
                    if (loadingWindow) {
                        loadingWindow.remove();
                        loadingWindow = null;
                    }
                    if (e.error === undefined || e.error === null) {
                        console.error(Api.Locale.get(e.string), e);
                        Api.Window.createErrorWindow(Api.Locale.getAsDom(e.string), (e.retryable ? () => { Scene.Login(Api, Scene); } : null));
                    } else {
                        console.error(e.error, e);
                        Api.Window.createErrorWindow(Api.Locale.getAsDom(e.string, [e.error.toString()]), (e.retryable ? () => { Scene.Login(Api, Scene); } : null));
                    }
                }
            }, false);
            loginWindow.footer.appendChild(buttonOkElement);

            var buttonRegisterElement = document.createElement("button");
            buttonRegisterElement.style.float = "left";
            buttonRegisterElement.textContent = Api.Locale.get("window.accountLogin.register");
            buttonRegisterElement.addEventListener('click', () => {
              loginWindow.remove();
              initRegisterWindow();
            }, false);
            loginWindow.footer.appendChild(buttonRegisterElement);

            loginWindow.setCenterPos("50%", "70%");
            loginWindow.define();

            if (loadingWindow) {
                loadingWindow.remove();
                loadingWindow = null;
            }
        }
    });

})();
