var floors = [];
var selectingObject = null;
const objLoader = new THREE.OBJLoader();
const mtlLoader = new THREE.MTLLoader();

var Renderer = {
    Canvas: null,
    Renderer: null,
    Scene: null,
    MouseRay: new THREE.Raycaster(),
    TextureLoader: new THREE.TextureLoader(),
    Camera: null,
    AmbientLight: null,
    HemisphereLight: null,
    Cursor: null,
    Stats: null,
    Objects: [],
    Axis: null,
    Mouse: new THREE.Vector2(),
    setTime: function(minutes) {
        var daySin = Math.sin((minutes + 1080) / 720 * Math.PI);
        Renderer.AmbientLight.intensity = daySin / 3 + 2 / 3;
        Renderer.HemisphereLight.intensity = daySin / 5 + 0.3;
    },
    init: function(events) {
        Renderer.Stats = new Stats();
        Renderer.Stats.dom.style.display = "none";
        Renderer.Stats.dom.style.position = "absolute";
        Renderer.Stats.dom.style.left = "";
        Renderer.Stats.dom.style.right = "0px";
        Renderer.Stats.dom.style.top = "calc(100vh - 50px)";
        document.body.appendChild(Renderer.Stats.dom);

        Renderer.Canvas = document.createElement("canvas");
        document.body.appendChild(Renderer.Canvas);
        Renderer.Renderer = new THREE.WebGLRenderer({canvas: Renderer.Canvas});
        Renderer.Scene = new THREE.Scene();
        Renderer.Camera = new THREE.PerspectiveCamera(90, window.innerWidth / window.innerHeight, 1, 100000);
        Renderer.Camera.position.set(128, 50, 128);

        Renderer.AmbientLight = new THREE.AmbientLight(0xFFFFFF, 0.5);
        Renderer.Scene.add(Renderer.AmbientLight);
        Renderer.HemisphereLight = new THREE.HemisphereLight(0xFFFFFF, 0x202020, 1.2);
        Renderer.Scene.add(Renderer.HemisphereLight);

        Renderer.Cursor = new THREE.Mesh(new THREE.BoxGeometry(1, 0, 1), new THREE.MeshBasicMaterial({
            map: Renderer.TextureLoader.load("cursor.png"),
            transparent: true
        }));
        Renderer.Cursor.position.set(0, 0, 0);
        Renderer.Scene.add(Renderer.Cursor);

        Renderer.Axis = new THREE.AxesHelper(50);
        Renderer.Axis.visible = false;
        Renderer.Scene.add(Renderer.Axis);

        Renderer.Renderer.setSize(window.innerWidth, window.innerHeight);
        Renderer.Renderer.shadowMap.enabled = true;

        const controls = new THREE.OrbitControls(Renderer.Camera, Renderer.Canvas);

        var moving = false;
        var pushing = false;
        Renderer.Canvas.addEventListener('mousemove', e => {
            const element = event.currentTarget;
            const x = event.clientX - element.offsetLeft;
            const y = event.clientY - element.offsetTop;
            const w = element.offsetWidth;
            const h = element.offsetHeight;

            Renderer.Mouse.x = (x / w) * 2 - 1;
            Renderer.Mouse.y = -(y / h) * 2 + 1;
            moving = pushing;

            events.onMouseUpdate(event.clientX, event.clientY);
        });
        Renderer.Canvas.addEventListener('mousedown', e => {
            pushing = true;

            events.onMouseUpdate(event.clientX, event.clientY);
        });
        Renderer.Canvas.addEventListener('mouseup', e => {
            pushing = false;
            if (moving) {
                moving = false;
            } else {
                if (selectingObject) {
                    events.onClickMesh(selectingObject);
                }
            }
            events.onMouseUpdate(event.clientX, event.clientY);
        });
        document.addEventListener('keydown', e => {
            events.onKeyDown(e.code);
            events.onMouseUpdate(event.clientX, event.clientY);
        });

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

        var prevSelectingMaterial = null;
        function tick() {
            requestAnimationFrame(tick);
            Renderer.Stats.begin();

            controls.update();

            Renderer.MouseRay.setFromCamera(Renderer.Mouse, Renderer.Camera);
            var intersects = Renderer.MouseRay.intersectObjects(Renderer.Objects);
            if (intersects.length > 0) {
                selectingObject = intersects[0].object;
                if (0 <= Math.floor(intersects[0].point.x) && Math.floor(intersects[0].point.x) <= 255 && 0 <= Math.floor(intersects[0].point.z) && Math.floor(intersects[0].point.z) <= 255) {
                    Renderer.Cursor.position.x = Math.floor(intersects[0].point.x) + 0.5;
                    Renderer.Cursor.position.y = intersects[0].point.y + 0.01;
                    Renderer.Cursor.position.z = Math.floor(intersects[0].point.z) + 0.5;
                }
                Renderer.Axis.position.copy(intersects[0].point);
                if (prevSelectingMaterial != intersects[0].object.material) {
                    if (prevSelectingMaterial) prevSelectingMaterial.color.setRGB(0.8, 0.8, 0.8);
                    prevSelectingMaterial = intersects[0].object.material;
                }
                if (floors.includes(intersects[0].object)) {
                    intersects[0].object.material.color.setRGB(1, 0.8, 0);
                } else {
                    intersects[0].object.material.color.setRGB(0.5, 0.5, 1);
                }
            } else {
                if (selectingObject) selectingObject.material.color.setRGB(0.8, 0.8, 0.8);
                selectingObject = null;
            }

            Renderer.Stats.end();
            Renderer.Renderer.render(Renderer.Scene, Renderer.Camera);
        }
        tick();
    }
};
