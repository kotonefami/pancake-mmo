import GameObject from "./entity/object.js";
import DropItem from "./entity/dropitem.js";
import Entity from "./entity/entity.js";
import Character from "./entity/character.js";
import Mob from "./entity/mob.js";

import BufferApi from "./buffer.js";

const DONT_EXCLUDE = {id: -1};

export default class Broadcaster {
    constructor(server, objects) {
        this.server = server;
        this.objects = objects;
    }

    _broadcast(content, map_id, exclude_character, calcDist = true) {
        this.server.getCharacters().forEach(object => {
            if ((map_id == null || object.map == map_id) && object.id != exclude_character.id) {
                if (!calcDist || (calcDist && object.getDistance(exclude_character) < this.server.config.process_range)) {
                    object.sendEncrypt(content);
                }
            }
        })
    }

    add(value) {
        if (value instanceof Character) {
            this.characterAdd(value);
        } else if (value instanceof Mob) {
            this.mobAdd(value);
        } else if (value instanceof DropItem) {
            this.dropitemAdd(value);
        }
    }
    characterAdd(char) {
        if (!(char instanceof Character)) throw new Error("Unsupported type: " + char.constructor.name);
        this._broadcast([
            Buffer.from([0x03, 0x00]), // 2bytes
            BufferApi.strToBuffer(char.name, 32), // 32bytes
            BufferApi.intToBuffer(char.x, 2), // 2bytes
            BufferApi.intToBuffer(char.z, 2), // 2bytes
            char.serialize()
        ], char.map, char, false);
    }
    mobAdd(mob) {
        if (!(mob instanceof Mob)) throw new Error("Unsupported type: " + mob.constructor.name);
        this._broadcast([
            Buffer.from([0x03, 0x01]), // 2bytes
            BufferApi.intToBuffer(mob.x, 2), // 2bytes
            BufferApi.intToBuffer(mob.z, 2), // 2bytes
            mob.serialize()
        ], mob.map, mob, false);
    }
    dropitemAdd(dropitem) {
        if (!(dropitem instanceof DropItem)) throw new Error("Unsupported type: " + dropitem.constructor.name);
        this._broadcast([
            Buffer.from([0x03, 0x02]), // 2bytes
            BufferApi.intToBuffer(dropitem.x, 2), // 2bytes
            BufferApi.intToBuffer(dropitem.z, 2), // 2bytes
            dropitem.serialize()
        ], dropitem.map, dropitem, false);
    }
    remove(object) {
        if (!(object instanceof GameObject)) throw new Error("Unsupported type: " + object.constructor.name);
        this._broadcast([
            Buffer.from([0x03, 0x03]), // 2bytes
            BufferApi.intToBuffer(object.id, 4) // 4bytes
        ], object.map, object, false);
    }
    entityMove(entity) {
        if (!(entity instanceof Entity)) throw new Error("Unsupported type: " + entity.constructor.name);
        this.objectMove(entity, entity.substatus.mspd);
    }
    objectMove(object, mspd) {
        if (!(object instanceof GameObject)) throw new Error("Unsupported type: " + object.constructor.name);
        if (mspd < 1 || mspd > 255) throw new Error("Not excepted number (Range: 1-255): " + mspd);
        this._broadcast([
            Buffer.from([0x04]), // 1byte
            BufferApi.intToBuffer(object.id, 4), // 4bytes
            BufferApi.intToBuffer(mspd, 1), // 1byte
            BufferApi.intToBuffer(object.x, 2), // 2bytes
            BufferApi.intToBuffer(object.z, 2) // 2bytes
        ], object.map, object, true);
    }
    // TODO: moveEndは廃止になったはずでは？
    objectMoveEnd(object) {
        this._broadcast([
            Buffer.from([0x04, 0x01]), // 2bytes
            BufferApi.intToBuffer(object.id, 4), // 4bytes
            BufferApi.intToBuffer(object.x, 2), // 2bytes
            BufferApi.intToBuffer(object.z, 2) // 2bytes
        ], object.map, object, false);
    }
    status(value) {
        if (value instanceof Character) {
            this.characterStatus(value);
        } else if (value instanceof Mob) {
            this.mobStatus(value);
        } else if (value instanceof DropItem) {
            this.dropitemStatus(value);
        }
    }
    characterStatus(char) {
        if (!(char instanceof Character)) throw new Error("Unsupported type: " + char.constructor.name);
        this._broadcast([
            Buffer.from([0x02, 0x00]),
            char.serialize()
        ], char.map, DONT_EXCLUDE, false);
    }
    mobStatus(mob) {
        if (!(mob instanceof Mob)) throw new Error("Unsupported type: " + mob.constructor.name);
        this._broadcast([
            Buffer.from([0x02, 0x01]),
            mob.serialize()
        ], mob.map, DONT_EXCLUDE, false);
    }
    dropitemStatus(dropitem) {
        if (!(dropitem instanceof DropItem)) throw new Error("Unsupported type: " + dropitem.constructor.name);
        this._broadcast([
            Buffer.from([0x02, 0x02]),
            dropitem.serialize()
        ], dropitem.map, DONT_EXCLUDE, false);
    }
}
