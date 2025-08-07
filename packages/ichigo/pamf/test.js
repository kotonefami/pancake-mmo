const Map = require("./map.js");

(async function() {
    var map = new Map();
    await map.loadFromFile("ixcia.pancakemap");
    console.log(map);
})();


