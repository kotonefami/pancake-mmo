export default class Object {
    constructor(server) {
        this.server = server;

        this.name = "New " + this.constructor.name;
        this.id = -1;

        this.map = 0;

        this.x = 0;
        this.z = 0;
    }

    isSameMap(entity) {
        return ("loggedIn" in entity ? entity.loggedIn : true) && this.map === entity.map
    }
    getDistance(entity) {
        return Math.sqrt(((this.x - entity.x) ** 2) + ((this.z - entity.z) ** 2));
    }
    getNearEntity(entities, dist, filter = null, foundToEnd = false) {
        var result = null;
        var minDist = Infinity;
        var _filter = filter || (entity => true);
        var _entities = Object.values(entities);
        for (var i = 0; i < _entities.length; i++) {
            var entity = _entities[i];
            if (entity != this && this.isSameMap(entity)) {
                var mobDist = this.getDistance(entity);
                if (mobDist <= dist && minDist >= mobDist && _filter(entity)) {
                    if (foundToEnd) return entity;
                    result = entity;
                    minDist = mobDist;
                }
            }
        }
        return result;
    }
}