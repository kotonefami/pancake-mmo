pancake.core.exposeLocalApi("Locale", function(Api) {

    var strings = {};

    const get = (stringKey, replacer = []) => {
        var str = Object.keys(strings).includes(stringKey) ? strings[stringKey] : "";
        for (var i = 0; i < replacer.length; i++) {
            str = str.replace("%" + i, replacer);
        }
        return str;
    };
    const getAsDom = (stringKey, replacer = []) => {
        var str = get(stringKey, replacer);
        var element = document.createElement("template");
        element.innerHTML = str.replace(/[&'`"<>]/g, function(match) {
            return {
              '&': '&amp;',
              "'": '&#x27;',
              '`': '&#x60;',
              '"': '&quot;',
              '<': '&lt;',
              '>': '&gt;',
            }[match];
        }).replace(/(\[#[0-9a-fA-F]{6}\]|\[#\]|\[\+\])/g, function(match) {
            var colorMatch = /\[#([0-9a-fA-F]{6})\]/g.exec(match);
            if (colorMatch !== null) {
                return `<span style="color: #${colorMatch[1]};">`;
            } else if (match === "[#]") {
                return "</span>";
            } else if (match === "[+]") {
                return "<br>";
            }
        });
        return element.content;
    }
    const set = (dict) => {
        Object.assign(strings, dict);
    };

    return {
        get: get,
        getAsDom: getAsDom,
        set: set
    };

});
