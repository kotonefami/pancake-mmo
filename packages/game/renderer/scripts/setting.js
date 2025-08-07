pancake.core.exposeLocalApi("Setting", function(Api) {

    const getItems = () => preload.setting.getAll();
    const get = (keys, def = null) => {
        return preload.setting.get(keys, def);
    };
    const set = (keys, value) => {
        preload.setting.set(keys, value);
        Api.Sound.refreshSetting();
    };

    return {
        getItems: getItems,
        get: get,
        set: set
    };

}, {
    exposeOnDebug: true
});
