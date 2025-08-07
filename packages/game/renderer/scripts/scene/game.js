// Api.Window.setProgress(30);
// document.getElementsByClassName("mask_ui")[0].classList.add("show");

// TODO: 製品版になったら外してね
var Renderer = null;

pancake.core.exposeScene("Game", async function(Api, Scene, server, token, user_key) {

    // レンダリングする際の補正値
    const RENDER_ADJUST_Y = 0.1;
    // キャラクターが乗り越える・飛び越えられる高さの値
    const ABLE_TO_OVER_HEIGHT = 1;

    // キャラクターモデルタイプ定数
    const CHARACTER_MODEL_DEFAULT = 0;
    const CHARACTER_MODEL_OBJECT = 1;

    // 影のジオメトリ
    const shadowGeometry = new THREE.PlaneGeometry(1, 1);
    // 影のマテリアル
    const shadowMaterial = new THREE.MeshBasicMaterial({
        transparent: true,
        map: Api.Loader.get("textures/misc/shadow")
    });
    // キャラクターモデル（デフォルト）のジオメトリ
    const characterVerticalGeometry = new THREE.PlaneGeometry(1, 2);

    var connection = null;
    var floorRay = new THREE.Raycaster();

    function vec3(vector2) {
        return new THREE.Vector3(vector2.x, 0, vector2.y);
    }
    function getFloorY(position) {
        floorRay.set(position.clone().setY(100), new THREE.Vector3(0, -1, 0));
        var intersects = floorRay.intersectObjects(Renderer.Objects.Floors);
        if (intersects.length > 0) {
            return -(intersects[0].distance - floorRay.ray.origin.y) + RENDER_ADJUST_Y;
        } else {
            return null;
        }
    }

    class Entity {

        constructor(id, name) {
            this.id = id;
            this.name = name;

            this.hp = 0;
            this.maxhp = 0;
            this.sp = 0;
            this.maxsp = 0;
            this.level = 1;
            this.exp = 0;
            this.maxexp = 10;
            this.status = {
                str: 1,
                agi: 1,
                vit: 1,
                int: 1,
                dex: 1,
                luk: 1
            };
            this.substatus = {
                mspd: 1,
                aspd: 1
            };

            this.sitting = false;
            this.sleeping = false;

            this.model_type = CHARACTER_MODEL_DEFAULT;
            this.texture_id = 0;
            this.cloth_id = 0;
            this.rotation_id = 0;
            this.model_id = "reimu";

            this.permission = 0;

            this.onLoaded = false;

            this.object = new THREE.Group();
            this.object.position.set(0.5, 0, 0.5);

            this.shadow = new THREE.Mesh(
                shadowGeometry,
                shadowMaterial
            );
            this.shadow.rotation.x = -1.5;
            this.shadow.renderOrder = 0;
            // this.shadow.onBeforeRender = r => r.clearDepth();

            this._movePoints = [];
            this._prevRotUnit = null;

            this.isMe = this instanceof MyCharacter;
        }

        static calcColor(lightIntensity) {
            var intensity = Math.min(lightIntensity, 1);
            var colorItem = Math.floor(intensity * 100 + 50).toString(16).padStart(2, "0");
            return parseInt("0x" + colorItem + colorItem + colorItem, 16);
        }

        updateTexture() {
            if (this.model_type === CHARACTER_MODEL_DEFAULT) {
                const addTextureLayer = texture_id => {
                    var texture = Api.Loader.get("textures/" + texture_id);
                    texture.magFilter = THREE.NearestFilter; // ドット絵のアンチエイリアス無効

                    var obj = new THREE.Mesh(
                      characterVerticalGeometry,
                      new THREE.MeshLambertMaterial({
                        transparent: true,
                        map: texture
                      })
                    );
                    obj.receiveShadow = true;
                    obj.renderOrder = 1;
                    obj.onBeforeRender = r => r.clearDepth();
                    obj.position.y += 0.8;
                    obj.material.color.setHex(Entity.calcColor(Renderer.AmbientLight.intensity));
                    this.object.add(obj);
                    return obj;
                }

                this.object.remove(...this.object.children);
                if (this.sitting) {
                    addTextureLayer(`entity/${this.texture_id}/${this.rotation_id}a`).position.y -= 0.6;
                    addTextureLayer(`cloth/${this.cloth_id}/sitting_${this.rotation_id}`).position.y -= 0.6;
                    addTextureLayer(`entity/${this.texture_id}/${this.rotation_id}b`).position.y -= 0.6;
                } else if (this.sleeping) {
                    // TODO : 横にしなきゃいけないよなあ…また新しくテクスチャつくるんか…
                } else {
                    addTextureLayer(`entity/${this.texture_id}/${this.rotation_id}a`);
                    addTextureLayer(`cloth/${this.cloth_id}/${this.rotation_id}`);
                    addTextureLayer(`entity/${this.texture_id}/${this.rotation_id}b`);
                }
            }
        }
        updateRotation() {
            if (this._prevRotUnit === null) this._prevRotUnit = new THREE.Vector3(0, 0, 3);

            if (this.model_type === CHARACTER_MODEL_DEFAULT) {
                var rot = Math.atan2(this._prevRotUnit.z, this._prevRotUnit.x) * 180 / Math.PI;

                // TODO: atan2を使うことは確か（https://qiita.com/NNNiNiNNN/items/ab983db04bcb1a70dd8e）だが、そもそもこれでいいのか？もっとifじゃなくて効率のいい方法はない？

                rot -= Renderer.Rotation;

                if (rot < -180) {
                    rot = 180 + (rot + 180);
                }
                if (rot > 180) {
                    rot = -180 + (rot - 180);
                }

                if (rot < -180 + 22.5) {
                    var detected = 4;
                } else if (rot < -135 + 22.5) {
                    var detected = 5;
                } else if (rot < -90 + 22.5) {
                    var detected = 6;
                } else if (rot < -45 + 22.5) {
                    var detected = 7;
                } else if (rot < 0 + 22.5) {
                    var detected = 0;
                } else if (rot < 45 + 22.5) {
                    var detected = 1;
                } else if (rot < 90 + 22.5) {
                    var detected = 2;
                } else if (rot < 135 + 22.5) {
                    var detected = 3;
                } else {
                    var detected = 4;
                }

                if (detected != this.rotation_id) {
                    this.rotation_id = detected;
                    this.updateTexture();
                }
            } else {
                this.object.lookAt(this.object.position.x + this._prevRotUnit.x, this.object.position.y, this.object.position.z + this._prevRotUnit.z);
            }
        }

        move(x, z, mspd) {
            if (!(this.sitting || this.sleeping)) {
                this.substatus.mspd = mspd;

                if (this.isMe) {
                    var mePos = new THREE.Vector2(Math.floor(this.object.position.x) + 0.5, Math.floor(this.object.position.z) + 0.5);

                    if (this._movePoints.length > 0 && this._movePoints[this._movePoints.length - 1].equals(new THREE.Vector3(x + 0.5, 0, z + 0.5))) {
                        return;
                    }

                    var goalPos = new THREE.Vector2(x + 0.5, z + 0.5);
                    var rotUnit = goalPos.clone().sub(mePos).normalize();

                    while (true) {
                        var nextPos = mePos.clone().add(rotUnit);

                        // 次に確認する位置を算出
                        var flooredNextPos = nextPos.clone().floor();

                        // マップフォーマット外除外
                        if (nextPos.x < 0 || nextPos.x > 255 || nextPos.z < 0 || nextPos.z > 255) break;

                        // 目標地点到達検出
                        if (mePos.distanceTo(goalPos) < 0.5) break;

                        // 移動可能データチェック
                        if (!Renderer.Map.entryData[flooredNextPos.y][flooredNextPos.x]) break;

                        // 高低差チェック
                        if (Math.abs(getFloorY(vec3(mePos)) - getFloorY(vec3(flooredNextPos))) > ABLE_TO_OVER_HEIGHT) break;

                        // 他キャラクター位置チェック
                        var breakFlag = false;
                        for (var character of Renderer.Objects.Characters) {
                            if (Math.floor(character.object.position.x) === flooredNextPos.x && Math.floor(character.object.position.z) === flooredNextPos.y) {
                                breakFlag = true;
                                break;
                            }
                        }
                        if (breakFlag) break;

                        mePos.add(rotUnit);
                    }
                    mePos.floor();
                    this._movePoints = [new THREE.Vector3(mePos.x + 0.5, 0, mePos.y + 0.5)];

                    for (var onMoveEvent of this.onMoveEvents) {
                        onMoveEvent(this._movePoints);
                    }
                } else {
                    this._movePoints = [new THREE.Vector3(x + 0.5, 0, z + 0.5)];
                }
            }

            this._prevRotUnit = new THREE.Vector3(x + 0.5, 0, z + 0.5).sub(new THREE.Vector3(this.object.position.x, 0, this.object.position.z));
            this.updateRotation();
        }

        update(delta) {
            if (this.onLoaded) {
                // console.log((1000 / 60) / pancake.debug.stats.getDelta());
                if (this._movePoints.length > 0) {
                    // var timeDelta = 1 / 60;
                    var posVector2 = new THREE.Vector2(this.object.position.x, this.object.position.z);
                    var moveUnit = new THREE.Vector2(this._movePoints[0].x, this._movePoints[0].z).sub(posVector2).normalize();

                    var prevDistance = Infinity;
                    var speed = 0.02 * (4 + this.substatus.mspd * 0.6);
                    this.object.position.x += moveUnit.x * speed;
                    this.object.position.z += moveUnit.y * speed;
                    var distance = this.object.position.distanceTo(this._movePoints[0]);
                    if (prevDistance < distance || distance < 0.200 + speed * 0.75) {
                        this._movePoints.shift();
                        this.object.position.x = Math.floor(this.object.position.x) + 0.5;
                        this.object.position.z = Math.floor(this.object.position.z) + 0.5;
                    }
                    prevDistance = distance;
                    if (this.isMe) {
                        this.updateCamera();
                    }
                }

                var newY = getFloorY(this.object.position);
                if (newY !== null && this.object.position.y !== newY) {
                    this.object.position.y = newY;
                    this.updateCamera();
                }

                this.shadow.position.copy(this.object.position);
                if (pancake.debug.isEnabled && this.isMe) {
                    var position = Renderer.Objects.Me.object.position.clone().multiply(new THREE.Vector3(1, 10, 1)).floor().divide(new THREE.Vector3(1, 10, 1));
                    pancake.debug.setText("現在位置", position.x + " " + position.y + " " + position.z);
                }
            }
        }

        attach(args) {
            this.hp = args.hp;
            this.maxhp = args.maxhp;
            this.sp = args.sp;
            this.maxsp = args.maxsp;
            this.level = args.level;
            this.exp = args.exp;
            this.maxexp = args.maxexp;
            this.status.str = args.status.str;
            this.status.agi = args.status.agi;
            this.status.vit = args.status.vit;
            this.status.int = args.status.int;
            this.status.dex = args.status.dex;
            this.status.luk = args.status.luk;
            this.substatus.atk = args.substatus.atk;
            this.substatus.def = args.substatus.def;
            this.substatus.mspd = args.substatus.mspd;
            this.substatus.aspd = args.substatus.aspd;

            // this.model_type = CHARACTER_MODEL_OBJECT;
            // this.model_id = "reimu";
            // this.model_id = "illya";
            // TODO: model_id
            this.texture_id = args.texture_id;
            this.cloth_id = args.cloth_id;
            this.permission = args.permission;

            if (this.model_type === CHARACTER_MODEL_DEFAULT) {
                this.updateTexture();
            } else if (this.model_type === CHARACTER_MODEL_OBJECT) {
                this.object.add(Api.Loader.get(this.model_id));
            }
            return this;
        }

        register() {
            Renderer.Scene.attach(this.object);
            Renderer.Scene.add(this.shadow);
        }
        remove() {
            this._release(this.object);
            this._release(this.shadow);
        }
        _release(object) {
            Renderer.Scene.remove(object);
            if (object.geometry) object.geometry.dispose();
            if (object.material) object.material.dispose();
            if (object.texture) object.texture.dispose();
        }
    }

    class Character extends Entity {

    }

    class MyCharacter extends Character {
        constructor(id, name) {
            super(id, name);
            this.onMoveEvents = [];
        }

        updateCamera() {
            const radian = Renderer.Rotation * Math.PI / 180;
            if (Api.Setting.get(["thirdPerson"], true)) {
                Renderer.Camera.position.x = this.object.position.x + Math.cos(radian) * 1.5;
                Renderer.Camera.position.y = this.object.position.y + 8;
                Renderer.Camera.position.z = this.object.position.z + Math.sin(radian) * 1.5;
                Renderer.Camera.lookAt(this.object.position);
            } else {
                Renderer.Camera.position.copy(this.object.position);
                Renderer.Camera.position.y += 2;
                Renderer.Camera.rotation.y = radian + Math.PI / 2;
            }
            if (this.model_type === CHARACTER_MODEL_DEFAULT) {
                const radian = Renderer.Rotation * Math.PI / 180;
                this.object.rotation.x = Renderer.Camera.rotation.x;
                this.object.rotation.z = -radian + Math.PI / 2;
            }

            this.updateRotation();
        }

        attach(args) {
            super.attach(args);
            if (this.hp > this.maxhp) {
                document.getElementById("hp").getElementsByTagName("div")[0].style.width = "100%";
            } else {
                document.getElementById("hp").getElementsByTagName("div")[0].style.width = this.hp / this.maxhp * 100 + "%";
            }
            document.getElementById("hp").getElementsByTagName("span")[0].innerHTML = this.hp + " / " + this.maxhp;
            if (this.hp / this.maxhp < 0.1) {
                document.getElementById("hp").getElementsByTagName("div")[0].classList.add("low");
            } else {
                document.getElementById("hp").getElementsByTagName("div")[0].classList.remove("low");
            }
            if (this.sp > this.maxsp) {
                document.getElementById("sp").getElementsByTagName("div")[0].style.width = "100%";
            } else {
                document.getElementById("sp").getElementsByTagName("div")[0].style.width = this.sp / this.maxsp * 100 + "%";
            }
            document.getElementById("sp").getElementsByTagName("span")[0].innerHTML = this.sp + " / " + this.maxsp;
            if (this.sp / this.maxsp < 0.1) {
                document.getElementById("sp").getElementsByTagName("div")[0].classList.add("low");
            } else {
                document.getElementById("sp").getElementsByTagName("div")[0].classList.remove("low");
            }
            return this;
        }

        onMove(event) {
            this.onMoveEvents.push(event);
        }
    }

    Renderer = {
        Canvas: null,
        Renderer: null,
        Scene: null,
        MouseRay: new THREE.Raycaster(),
        TextureLoader: new THREE.TextureLoader(),
        Camera: null,
        AmbientLight: null,
        HemisphereLight: null,
        SunsetLight: null,
        Cursor: null,
        Map: null,
        Objects: {
            Me: null,
            Characters: [],
            Map: [],
            Floors: []
        },
        Flags: {
            Operatable: true,
            Renderable: true
        },
        Stats: null,
        Rotation: 90,
        Mouse: new THREE.Vector2(),
        init: async function() {
            return new Promise(async (resolve, reject) => {
                Renderer.Canvas = document.createElement("canvas");
                document.body.appendChild(Renderer.Canvas);
                Renderer.Renderer = new THREE.WebGLRenderer({canvas: Renderer.Canvas});
                Renderer.Scene = new THREE.Scene();
                Renderer.Camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 1, 16);

                Renderer.AmbientLight = new THREE.AmbientLight(0xFFFFFF, 0.5);
                Renderer.Scene.add(Renderer.AmbientLight);
                Renderer.SunsetLight = new THREE.AmbientLight(0xFFB000, 0);
                Renderer.Scene.add(Renderer.SunsetLight);
                Renderer.HemisphereLight = new THREE.HemisphereLight(0xFFFFFF, 0x202020, 1.2);
                Renderer.Scene.add(Renderer.HemisphereLight);

                Renderer.Cursor = new THREE.Mesh(new THREE.BoxGeometry(1, 0, 1), new THREE.MeshBasicMaterial({
                    map: Api.Loader.get("textures/misc/3d_cursor"),
                    transparent: true
                }));
                Renderer.Cursor.position.set(0, 0, 0);
                Renderer.Scene.add(Renderer.Cursor);

                Renderer.Renderer.shadowMap.enabled = true;

                (function initResize() {
                    function onResize() {
                        const width = window.innerWidth;
                        const height = window.innerHeight;
                        Renderer.Renderer.setPixelRatio(window.devicePixelRatio);
                        Renderer.Renderer.setSize(width, height);
                        Renderer.Camera.aspect = width / height;
                        Renderer.Camera.updateProjectionMatrix();
                    }
                    onResize();
                    window.addEventListener('resize', onResize);
                })();
                (function initCursorMove() {
                    var textElement = null;
                    function textRender() {
                        if (!textElement) {
                            textElement = document.createElement("span");
                            textElement.id = "charname";
                            textElement.style.width = "200px";
                            document.getElementById("ui").appendChild(textElement);
                        }
                        function render(character) {
                            var width = window.innerWidth, height = window.innerHeight;
                            var widthHalf = width / 2, heightHalf = height / 2;

                            var pos = character.object.position.clone();
                            pos.project(Renderer.Camera);
                            textElement.textContent = character.name;
                            textElement.style.left = (( pos.x * widthHalf ) + widthHalf - (parseInt(textElement.style.width.replace("px", "")) / 2)) + "px";
                            textElement.style.top = - ( pos.y * heightHalf ) + heightHalf + 15 + "px";
                            textElement.classList.remove(...textElement.classList);
                            if (character.permission > 0) {
                                textElement.classList.add("gm-character");
                            }
                        }
                        Renderer.MouseRay.setFromCamera(Renderer.Mouse, Renderer.Camera);
                        var textRendered = false;
                        var objects = Renderer.Objects.Me.object.children.concat(...Renderer.Objects.Characters.map(c => c.object.children));
                        var intersects = Renderer.MouseRay.intersectObjects(objects);
                        if (intersects.length > 0) {
                            for (var i = 0; i < intersects.length; i++) {
                                if (Renderer.Objects.Me.object.children.includes(intersects[i].object)) {
                                    render(Renderer.Objects.Me);
                                    textRendered = true;
                                } else {
                                    for (var s = 0; s < Renderer.Objects.Characters.length; s++) {
                                        if (Renderer.Objects.Characters[s].object.children.includes(intersects[i].object)) {
                                            render(Renderer.Objects.Characters[s]);
                                            textRendered = true;
                                        }
                                    }
                                }
                            }
                        }
                        if (!textRendered) {
                            textElement.textContent = "";
                        }
                    }
                    Renderer.Canvas.addEventListener('mousemove', e => {
                        const element = e.currentTarget;
                        const x = e.clientX - element.offsetLeft;
                        const y = e.clientY - element.offsetTop;
                        const w = element.offsetWidth;
                        const h = element.offsetHeight;

                        Renderer.Mouse.x = (x / w) * 2 - 1;
                        Renderer.Mouse.y = -(y / h) * 2 + 1;

                        textRender();
                    });
                })();
                (function initPlayerMove(event) {
                    var interval = null;
                    var rotateStartPos = null;
                    var moved = false;
                    var rightClickCount = 0;

                    function mouseUp(e) {
                        moved = false;
                        if (e.which === 1) {
                            clearInterval(interval);
                        } else if (e.which === 3) {
                            if (Renderer.Flags.Operatable) {
                                rotateStartPos = null;
                                Api.Cursor.setCursor(Api.Cursor.CursorType.Normal);
                            }
                        }
                    }
                    function mouseDown(e) {
                        moved = false;
                        if (e.which === 1) {
                            interval = setInterval(move, 50);
                        } else if (e.which == 3) {
                            rightClickCount++;
                            setTimeout(() => {rightClickCount = 0;}, 500);
                            if (Renderer.Flags.Operatable) {
                                rotateStartPos = new THREE.Vector2(e.offsetX, e.offsetY);
                                Api.Cursor.setCursor(Api.Cursor.CursorType.Rotate);
                                Api.Cursor.refreshImage();
                                if (!moved && rightClickCount === 2) {
                                    rightClickCount = 0;
                                    Renderer.Rotation = 90;
                                    Renderer.Objects.Me.updateCamera(Renderer.Camera);
                                }
                            }
                        }
                    }
                    function mouseMove(e) {
                        moved = false;
                        if (e.which === 3) {
                            if (Renderer.Flags.Operatable) {
                                if (rotateStartPos) {
                                    Renderer.Rotation += rotateStartPos.sub(new THREE.Vector2(e.offsetX, e.offsetY)).x;
                                    if (Renderer.Rotation < -180) Renderer.Rotation = 180;
                                    if (Renderer.Rotation > 180) Renderer.Rotation = -180;
                                }

                                Renderer.Objects.Me.updateCamera(Renderer.Camera);
                                rotateStartPos = new THREE.Vector2(e.offsetX, e.offsetY);
                                Api.Cursor.cursorType = Api.Cursor.CursorType.Rotate;
                            }
                        }
                    }
                    function mouseClick(e) {
                        moved = false;
                        if (e.which === 1) {
                            move();
                        }
                    }

                    Renderer.Canvas.addEventListener("mousedown", mouseDown);
                    Renderer.Canvas.addEventListener("mouseup", mouseUp);
                    Renderer.Canvas.addEventListener("mousemove", mouseMove);
                    Renderer.Canvas.addEventListener("mouseleave", mouseUp);
                    Renderer.Canvas.addEventListener("click", mouseClick);

                    function move() {
                        if (Renderer.Flags.Operatable) {
                            var clickPoint = new THREE.Vector2(Renderer.Cursor.position.x, Renderer.Cursor.position.z).floor();
                            if (clickPoint.equals(new THREE.Vector2(Renderer.Objects.Me.object.position.x, Renderer.Objects.Me.object.position.z).floor())) return;
                            event(clickPoint);
                        }
                    }
                })((clickPoint) => {
                    Renderer.Objects.Me.move(clickPoint.x, clickPoint.y, Renderer.Objects.Me.substatus.mspd, Renderer.Camera);
                });

                resolve();
            });
        },
        start: function() {
            (function tick() {
                pancake.debug.stats.begin();

                if (Renderer.Flags.Renderable) {
                    if (Renderer.Flags.Operatable) {
                        Renderer.MouseRay.setFromCamera(Renderer.Mouse, Renderer.Camera);
                        var intersects = Renderer.MouseRay.intersectObjects(Renderer.Objects.Floors);
                        if (intersects.length > 0) {
                            Renderer.Cursor.visible = Renderer.Objects.Floors.includes(intersects[0].object);
                            Renderer.Cursor.position.x = Math.floor(intersects[0].point.x) + 0.5;
                            Renderer.Cursor.position.y = intersects[0].point.y + 0.01;
                            Renderer.Cursor.position.z = Math.floor(intersects[0].point.z) + 0.5;
                        }
                    }

                    if (Renderer.Objects.Me) {
                        if (Renderer.Objects.Me.object.position.x < 0) {
                            Renderer.Objects.Me.object.position.x = 0.5;
                        }
                        if (Renderer.Objects.Me.object.position.z < 0) {
                            Renderer.Objects.Me.object.position.z = 0.5;
                        }
                        if (Renderer.Objects.Me.object.position.x >= 256) {
                            Renderer.Objects.Me.object.position.x = 255.5;
                        }
                        if (Renderer.Objects.Me.object.position.z >= 256) {
                            Renderer.Objects.Me.object.position.z = 255.5;
                        }
                        Renderer.Objects.Me.update(pancake.debug.stats.getDelta(), Renderer.Camera);
                    }

                    for (var character of Renderer.Objects.Characters) {
                        character.update(pancake.debug.stats.getDelta());
                    }

                    Renderer.Renderer.render(Renderer.Scene, Renderer.Camera);
                }
                requestAnimationFrame(tick);
                pancake.debug.stats.end();
            })();
        },
        setMap: function(mapFile) {
            var mapData = Api.Loader.get("maps/" + mapFile);
            Renderer.Map = mapData;

            const objLoader = new THREE.OBJLoader();
            const mtlLoader = new THREE.MTLLoader();
            for (var object of Renderer.Objects.Map) {
                Renderer.Scene.remove(object);
                if (object.geometry) object.geometry.dispose();
                if (object.material) object.material.dispose();
                if (object.texture) object.texture.dispose();
            }
            Renderer.Objects.Map = [];
            Renderer.Objects.Floors = [];

            var material = mtlLoader.parse(mapData.mtlData);
            material.manager = {
                getHandler: () => {
                    return {
                        setCrossOrigin: false,
                        load: (url, onLoad, onProgress, onError) => {
                            return Api.Loader.get(url.replace(/\..*$/g, ""));
                        }
                    };
                }
            };
            material.preload();
            objLoader.setMaterials(material);
            var object = objLoader.parse(mapData.objData);
            for (var mesh of object.children) {
                mesh.material.side = THREE.DoubleSide;
                if (mesh.material.map) {
                    mesh.material.map.wrapS = THREE.RepeatWrapping;
                    mesh.material.map.wrapT = THREE.RepeatWrapping;
                    mesh.material.map.repeat.set(10, 10);
                    // TODO : 縦長メッシュはメッシュの長さの1/10になって大変。修正。
                }
                if (mapData.floorObjects.includes(mesh.name)) {
                    Renderer.Objects.Floors.push(mesh);
                }
            }

            object.receiveShadow = true;
            object.renderOrder = -1;
            object.position.x = 128;
            object.position.z = 128;
            Renderer.Scene.add(object);
            Renderer.Objects.Map.push(object);

            Api.Sound.playBgm(mapData.bgmId);
            console.debug("Set map:", mapData);
            pancake.debug.setText("マップ", `${mapData.name} (${mapData.id}) [PAMF0x${mapData.version.toString(16).padStart(2, "0")}]`);
        },
        setTime: function(minutes) {
            var flMin = minutes % (60 * 24);
            const zeroPad = (i) => i < 10 ? "0" + i : i;
            var daySin = (Math.sin((minutes + 1080) / 720 * Math.PI) + 1) / 2;
            Renderer.AmbientLight.intensity = daySin * 1.4 + 0.1;
            Renderer.HemisphereLight.intensity = daySin / 5 + 0.1;
            if (minutes > 17 * 60 && minutes < 19 * 60) {
                Renderer.SunsetLight.intensity = Math.sin((minutes - 17 * 60) * Math.PI / 120);
            } else if (minutes > 4 * 60 && minutes < 6 * 60) {
                Renderer.SunsetLight.intensity = Math.sin((minutes - 4 * 60) * Math.PI / 120);
            } else {
                Renderer.SunsetLight.intensity = 0;
            }

            var color = Entity.calcColor(Renderer.AmbientLight.intensity);
            for (var character of Renderer.Objects.Characters) {
                for (var object of character.object.children) {
                    if (object.material === undefined || object.material.color === undefined) continue;
                    object.material.color.setHex(color);
                }
            }
            for (var object of Renderer.Objects.Me.object.children) {
                if (object.material === undefined || object.material.color === undefined) continue;
                object.material.color.setHex(color);
            }

            var timeFormatted = zeroPad(Math.floor(flMin / 60)) + ":" + zeroPad(flMin % 60);
            console.debug("Set time:", timeFormatted);
            pancake.debug.setText("時間", `${timeFormatted}`);
        }
    };

    preload.game.on("characterInitialized", async args => {
        // TODO : マップ移動の際もおそらくここが読み込まれるため、レンダラーの重複起動に気をつける
        await Renderer.init();
        Api.Theme.emit("game-init");
        setTimeout(Api.Mask.hide, 1000);

        if (Api.Loader.exist("maps/" + args.map)) {
            Renderer.setMap(args.map);
        } else {
            Renderer.Flags.Operatable = false;
            preload.game.logout(close=false);
            Api.Window.createErrorWindow(Api.Locale.getAsDom("window.error.message.invalidMap", [args.map]), null);
        }

        Renderer.Objects.Me = new MyCharacter(args.characters.me.id, args.characters.me.name).attach(args.characters.me);
        Renderer.Objects.Me.object.position.x = args.characters.me.x + 0.5;
        Renderer.Objects.Me.object.position.z = args.characters.me.z + 0.5;
        Renderer.Objects.Me.register();
        Renderer.Objects.Me.onLoaded = true;
        Renderer.Objects.Me.updateCamera(Renderer.Camera);
        Renderer.Objects.Me.onMove(async (movePoints) => {
            // TODO: try挟む必要ある？ソケットが閉じてそのときにエラーが飛ぶはず
            try {
                await connection.send.characterMove(movePoints[0].x, movePoints[0].z);
            } catch (err) {
                Renderer.Flags.Operatable = false;
                Api.Window.createErrorWindow(Api.Locale.getAsDom("window.error.message.disconnectedServer"), null);
                throw err;
            }
        });

        args.characters.other.forEach(charRaw => {
            var char = new Character(charRaw.id, charRaw.name).attach(charRaw);
            char.object.position.x = charRaw.x + 0.5;
            char.object.position.z = charRaw.z + 0.5;
            Renderer.Objects.Characters.push(char);
            char.register();
            char.onLoaded = true;
        });

        Renderer.start();
    });
    preload.game.on("mobInitialized", args => {

    });
    preload.game.on("dropitemInitialized", args => {

    });

    preload.game.on("characterStatus", args => {
        var character = null;
        var isMe = false;
        if (args.id == Renderer.Objects.Me.id) {
            character = Renderer.Objects.Me;
            isMe = true;
        } else {
            for (var i = 0; i < Renderer.Objects.Characters.length; i++) {
                if (args.id == Renderer.Objects.Characters[i].id) {
                    character = Renderer.Objects.Characters[i];
                    break;
                }
            }
        }
        character.attach(args);
    });
    preload.game.on("mobStatus", args => {

    });
    preload.game.on("dropitemStatus", args => {

    });

    preload.game.on("characterLoggedIn", args => {
        var char = new Character(args.id, args.name).attach(args);
        char.object.position.x = args.x + 0.5;
        char.object.position.z = args.z + 0.5;
        Renderer.Objects.Characters.push(char);
        char.register();
        char.onLoaded = true;
    });
    preload.game.on("mobLoggedIn", args => {

    });
    preload.game.on("dropitemLoggedIn", args => {

    });

    preload.game.on("objectLoggedOut", args => {
        for (var i = 0; i < Renderer.Objects.Characters.length; i++) {
            if (Renderer.Objects.Characters[i].id == args) {
                Renderer.Objects.Characters[i].remove();
                Renderer.Objects.Characters = Renderer.Objects.Characters.filter(x => x.id != args);
                break;
            }
        }
    });

    preload.game.on("objectMoved", args => {
        for (var i = 0; i < Renderer.Objects.Characters.length; i++) {
            if (Renderer.Objects.Characters[i].id == args.id) {
                Renderer.Objects.Characters[i].move(args.x, args.z, args.speed);
                break;
            }
        }
    });

    preload.game.on("chat", args => {
        if (args.isAnnounce) {
            Api.Announce.show("[ " + args.name + " ] : " + args.message);
        }
    });


    await Api.Mask.show();

    try {

        connection = await preload.game.login(server, token, user_key);

        if (connection) {
            Renderer.Flags.Operatable = true;
            Renderer.Flags.Renderable = true;
            document.body.classList = ["scene-game"];

            connection.ready();
            await connection.play();
        }

    } catch (e) {
        Renderer.Flags.Operatable = false;
        Renderer.Flags.Renderable = false;
        if (e.error === undefined || e.error === null) {
            console.error(Api.Locale.get(e.string));
            Api.Window.createErrorWindow(Api.Locale.getAsDom(e.string), (e.retryable ? () => { Scene.Login(Api, Scene); } : null));
        } else {
            console.error(Api.Locale.get(e.string, [e.error.toString()]));
            Api.Window.createErrorWindow(Api.Locale.getAsDom(e.string, [e.error.toString()]), (e.retryable ? () => { Scene.Login(Api, Scene); } : null));
        }
    }

});
