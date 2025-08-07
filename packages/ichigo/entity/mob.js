import BufferApi from "../buffer.js";

import Character from "./character.js";
import Entity from "./entity.js";
import DropItem from "./dropitem.js";

import BaseAI from "./ai/0_base.js";
import SexualAI from "./ai/1_sexual.js";

const AI_LIST = [
    BaseAI, SexualAI
];

export default class Mob extends Entity {
    constructor(server, mob_id) {
        super(server);

        this.mob_id = mob_id;
        this.ai = null;

        this.attach();
    }

    attach() {
        var data_db = this.server.mobData[this.mob_id.toString()];
        if (data_db) {
            this.name = data_db.name;
            this.level = data_db.level;

            this.element = data_db.element;
            this.type = data_db.type.split(",");
            this.substatus.atk = data_db.atk;
            this.substatus.def = data_db.def;
            this.substatus.mspd = data_db.mspd;
            this.substatus.aspd = data_db.aspd;
            this.drop_items = data_db.drop_items;
            this.ai = new AI_LIST[data_db.ai_id](this);
            // drop_items
            // id: results[i]["drop" + s + "_item_id"],
            // amount: results[i]["drop" + s + "_amount"],
            // rate: results[i]["drop" + s + "_rate"]
            // Itemを実装したらdieイベントに設定
            this.on("die", () => {
                this.drop_items.forEach(drop_item => {
                    if (Math.random() <= drop_item.rate) {
                        var location = new Location(this.map, this.x, this.z);
                        this.x += Math.floor((Math.random() - 0.5) * 4 * 10) / 10;
                        this.z += Math.floor((Math.random() - 0.5) * 4 * 10) / 10;
                        var dropitem = new DropItem(this.server, drop_item.id, drop_item.amount);
                        this.server.add(dropitem);
                    }
                });
            });
        } else {
            this.name = "Unknown Mob";
            this.level = 1;
            this.element = "none";
            this.type = [];
            this.substatus.atk = 1;
            this.substatus.def = 1;
            this.substatus.mspd = 1;
            this.substatus.aspd = 1;
        }
        this.statusCalc(true);
        return this;
    }

    serialize() {
        return Buffer.concat([
            BufferApi.intToBuffer(this.id, 4),
            BufferApi.intToBuffer(this.hp, 3),
            BufferApi.intToBuffer(this.maxhp, 3),
            BufferApi.intToBuffer(this.sp, 3),
            BufferApi.intToBuffer(this.maxsp, 3),
            BufferApi.intToBuffer(this.level, 2),
            BufferApi.intToBuffer(this.exp, 4),
            BufferApi.intToBuffer(this.maxexp, 4),
            BufferApi.intToBuffer(this.status.str, 1),
            BufferApi.intToBuffer(this.status.agi, 1),
            BufferApi.intToBuffer(this.status.vit, 1),
            BufferApi.intToBuffer(this.status.int, 1),
            BufferApi.intToBuffer(this.status.dex, 1),
            BufferApi.intToBuffer(this.status.luk, 1),
            BufferApi.intToBuffer(this.substatus.atk, 2),
            BufferApi.intToBuffer(this.substatus.def, 2),
            BufferApi.intToBuffer(this.substatus.mspd, 1),
            BufferApi.intToBuffer(this.substatus.aspd, 1),
            BufferApi.intToBuffer(this.mob_id, 2)
        ]);
// mob_idのほかにai_idもつける、いや、じゃそうすると独自格納フォーマットが必要…！？！？？！？
// モーションとかも入れたい。sleeping, レイス等
    }
}
