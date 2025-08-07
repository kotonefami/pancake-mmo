var positionText = document.getElementById("position");
var meshText = document.getElementById("mesh");

var objContent, mtlContent, bgmAudio;

function toggleFloor() {
    if (floors.includes(selectingObject)) {
        floors = floors.filter(o => o != selectingObject);
    } else {
        floors.push(selectingObject);
    }
}

Renderer.init({
    onClickMesh: (mesh) => {
        preload.windows.mapEditor.menu.object([
            "名前: " + selectingObject.name,
            "マテリアル: " + selectingObject.material.name,
            "位置: " + selectingObject.position.x + ", " + selectingObject.position.y + ", " + selectingObject.position.z,
            "回転: " + selectingObject.rotation.x + ", " + selectingObject.rotation.y + ", " + selectingObject.rotation.z,
            "大きさ: " + selectingObject.scale.x + ", " + selectingObject.scale.y + ", " + selectingObject.scale.z
        ], floors.includes(selectingObject));
    },
    onKeyDown: (key) => {
        if (key === "KeyF") {
            toggleFloor();
        }
    },
    onMouseUpdate: (x, y) => {
        var pos = Renderer.Cursor.position.clone().floor();
        var posY = Math.floor(Renderer.Cursor.position.y * 10) / 10;
        var attributes = [];
        if (floors.includes(selectingObject)) attributes.push("床");
        if (attributes.length == 0) attributes.push("なし");

        if (selectingObject) {
            Renderer.Axis.visible = true;
            Renderer.Cursor.visible = true;
            positionText.innerHTML = "(" + pos.x + ", " + posY + ", " + pos.z + ")<br>属性: " + attributes.join(", ");
            positionText.style.top = (y - positionText.getBoundingClientRect().height) + "px";
            positionText.style.left = (x + 5) + "px";
            meshText.innerHTML = "Name:" + selectingObject.name +
                                "<br>Mat:" + selectingObject.material.name +
                                "&nbsp;&nbsp;Pos:" + selectingObject.position.x + "," + selectingObject.position.y + "," + selectingObject.position.z +
                                "&nbsp;&nbsp;Rot:" + selectingObject.rotation.x + "," + selectingObject.rotation.y + "," + selectingObject.rotation.z +
                                "&nbsp;&nbsp;Sca:" + selectingObject.scale.x + "," + selectingObject.scale.y + "," + selectingObject.scale.z;
        } else {
            positionText.innerHTML = "";
            meshText.innerHTML = "";
            Renderer.Axis.visible = false;
            Renderer.Cursor.visible = false;
        }
    }
});

function strToUint8Arr(str) {
    var str = btoa(unescape(encodeURIComponent(str)));
    var charList = str.split('');
    var uintArray = [];
    for (var i = 0; i < charList.length; i++) {
        uintArray.push(charList[i].charCodeAt(0));
    }
    return new Uint8Array(uintArray);
}
async function loadObject(obj, mtl) {
    Renderer.Stats.dom.style.display = "block";
    meshText.innerHTML = "";

    objContent = obj.replace(/#.*\n+/g, "");
    mtlContent = mtl.replace(/#.*\n+/g, "").replace(/map_Kd .*(textures\/.*)/g, "map_Kd $1");

    // mtlLoader.setResourcePath("../../renderer/");
    var material = mtlLoader.parse(mtlContent);
    material.manager = {
        getHandler: () => {
            return {
                setCrossOrigin: false,
                load: (url, onLoad, onProgress, onError) => {
                    var image = new Image();
                    var texture = new THREE.Texture(image);
                    image.onload = () => { texture.needsUpdate = true };
                    image.src = URL.createObjectURL(new Blob([preload.windows.mapEditor.getAsset(url)]));
                    return texture;
                }
            };
        }
    };
    material.preload();
    objLoader.setMaterials(material);
    var object = objLoader.parse(objContent);
    object.children.forEach(mesh => {
        mesh.material.side = THREE.DoubleSide;
        if (mesh.material.map) {
            mesh.material.map.wrapS = THREE.RepeatWrapping;
            mesh.material.map.wrapT = THREE.RepeatWrapping;
            mesh.material.map.repeat.set(10, 10);
        }
        Renderer.Objects.push(mesh);
    });

    object.receiveShadow = true;
    object.renderOrder = -1;
    object.position.x = 128;
    object.position.z = 128;
    Renderer.Scene.add(object);

    return object;
}
function showDropping() {
    document.getElementById("drop").style.display = "block";
}
function hideDropping() {
    document.getElementById("drop").style.display = "none";
    meshText.innerHTML = "OBJファイル と MTLファイル をドロップしてください";
}
Renderer.Canvas.ondragover = function(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    showDropping();
};
document.getElementById("drop").ondragover = function(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
};
document.getElementById("drop").ondragleave = function(event) {
    hideDropping();
};
document.getElementById("drop").ondrop = async function(event) {
    event.preventDefault();
    hideDropping();

    var files = event.dataTransfer.files;
    if (files.length === 2) {
        var mtl = null;
        var obj = null;
        for (var file of files) {
            if (file.path.endsWith(".mtl")) {
                mtl = await (await fetch(file.path)).text();
            } else if (file.path.endsWith(".obj")) {
                obj = await (await fetch(file.path)).text();
            }
        }
        if (mtl !== null && obj !== null) {
            if (Renderer.Objects.length > 0) {
                if (confirm("現在編集中のファイルがあります。編集中の情報は破棄されますが、読み込みますか？")) {
                    Renderer.Objects.forEach(object => {
                        Renderer.Scene.remove(object);
                        if (object.geometry) object.geometry.dispose();
                        if (object.material) object.material.dispose();
                        if (object.texture) object.texture.dispose();
                    });
                    Renderer.Objects = [];
                    floors = [];

                    loadObject(obj, mtl);
                }
            } else {
                loadObject(obj, mtl);
            }
        } else {
            alert("OBJファイル と MTLファイル をドロップしてください");
        }
    } else if (files.length === 1) {
        if (files[0].path.endsWith(".pancakemap")) {
            await preload.windows.mapEditor.loadMap(await (await (await fetch(files[0].path)).blob()).arrayBuffer());

            document.getElementById("map_id").value = preload.windows.mapEditor.getItem("id");
            document.getElementById("map_name").value = preload.windows.mapEditor.getItem("name");
            document.getElementById("bgm_id").value = preload.windows.mapEditor.getItem("bgmId");

            loadObject(preload.windows.mapEditor.getItem("objData"), preload.windows.mapEditor.getItem("mtlData"));
            var mapFloors = preload.windows.mapEditor.getItem("floorObjects");
            floors = Renderer.Objects.filter(o => mapFloors.includes(o.name));
        } else {
            alert("OBJファイル と MTLファイル をドロップしてください");
        }
    } else {
        alert("OBJファイル と MTLファイル をドロップしてください");
    }
};

preload.windows.mapEditor.menu.onObjectMenu((type) => {
    if (type === "attributeFloor") {
        toggleFloor();
    }
});
preload.windows.mapEditor.menu.onMenu((value) => {
    if (value === "saveMap") {
        document.getElementById("map_save").click();
    }
});

document.getElementById("map_save").onclick = async () => {
    if (document.getElementById("map_id").value) {
        var mapId = parseInt(document.getElementById("map_id").value);
        var mapName = document.getElementById("map_name").value || "無題のマップ";
        var bgmId = parseInt(document.getElementById("bgm_id").value);
        if (isNaN(bgmId)) bgmId = 0;
        if (mapId < 0 || mapId > 65535) {
            alert("マップIDは0〜65535までしか指定できません。");
            return;
        }
        if (bgmId < 0 || bgmId > 255) {
            alert("BGMは0〜255までしか指定できません。");
            return;
        }
        if (strToUint8Arr(mapName).length > 32) {
            alert("マップ名は32バイト以下で入力してください。");
            return;
        }
        preload.windows.mapEditor.renewMap();
        preload.windows.mapEditor.setItem("id", mapId);
        preload.windows.mapEditor.setItem("name", mapName);
        preload.windows.mapEditor.setItem("bgmId", bgmId);
        preload.windows.mapEditor.setItem("objData", objContent);
        preload.windows.mapEditor.setItem("mtlData", mtlContent);

        var ray = new THREE.Raycaster();
        var entryData = [];
        const resolution = 4;
        for (var z = 0; z < 256; z++) {
            var entryDataRow = [];
            for (var x = 0; x < 256; x++) {
                var blockEntryData = [];
                for (var i = 0; i < resolution + 2; i++) {
                    if (i === 0 || i === resolution + 1) continue; // 両端にパディングを残すため2つ多くしておく
                    var blockEntryDataRow = [];
                    for (var s = 0; s < resolution + 2; s++) {
                        if (s === 0 || s === resolution + 1) continue; // 両端にパディングを残すため2つ多くしておく
                        ray.set(new THREE.Vector3(x + 1 / (resolution + 2) * i, 100, z + 1 / (resolution + 2) * s), new THREE.Vector3(0, -1, 0));
                        var intersects = ray.intersectObjects(Renderer.Objects);
                        if (intersects.length > 0) {
                            blockEntryDataRow.push(intersects.every(intersect => floors.includes(intersect.object)));
                        } else {
                            blockEntryDataRow.push(false);
                        }
                    }
                    blockEntryData.push(blockEntryDataRow);
                }
                entryDataRow.push(blockEntryData.flat().filter(s => s === false).length < resolution);
            }
            entryData.push(entryDataRow);
        }

        preload.windows.mapEditor.setItem("entryData", entryData);
        preload.windows.mapEditor.setItem("floorObjects", floors.map(o => o.name));
        await preload.windows.mapEditor.save();
    } else {
        alert("マップIDを指定してください。");
    }
};
// document.getElementById("map_entry_ratio_help").onclick = () => {
//     alert("侵入禁止オブジェクト割合とは？\n\n侵入禁止オブジェクト割合とは、1ブロックの範囲内に侵入禁止オブジェクトの面積がどのくらいを占めているかの閾値です。\n小さくすれば少しの侵入禁止オブジェクトの面積でもそのブロックは侵入禁止ブロックになり、大きくすれば侵入禁止オブジェクトの面積が大きくても侵入許可オブジェクトがあればそのブロックは侵入許可ブロックとなります。");
// }

var audioUrls = {};
document.getElementById("bgm_id").onchange = () => {
    var bgmId = document.getElementById("bgm_id");

    if (bgmAudio) {
        bgmAudio.pause();
    }


    if (!(bgmId.value in audioUrls)) {
        console.log("sounds/bgm/" + bgmId.value.padStart(2, "0") + ".mp3");
        audioUrls[bgmId.value] = URL.createObjectURL(new Blob([preload.windows.mapEditor.getAsset("sounds/bgm/" + bgmId.value.padStart(2, "0") + ".mp3")]));
    }
    bgmAudio = new Audio(audioUrls[bgmId.value]);
    bgmAudio.onended = () => {
        bgmAudio.currentTime = 0;
        bgmAudio.play();
    };
    bgmAudio.play();
};

pancake.core.loadFonts();

hideDropping();
