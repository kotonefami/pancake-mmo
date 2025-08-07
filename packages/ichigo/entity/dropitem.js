import "./object.js";
import "../item.js";

export default class DropItem extends Object {
    constructor(server, item_id, item_amount, location) {
        super(server);

        this.map = location.map;
        this.x = location.x;
        this.z = location.z;

        this.item = null;

        this.item_id = item_id;
        this.item_amount = item_amount;

        this.attach();
    }

    attach() {
        var data_db = this.server.itemData[this.item_id.toString()];
        if (data_db) {
            this.name = data_db.name;
            var item = new Item(this.item_id, this.item_amount);
            item.server = this.server;
            this.item = item;
        } else {
            this.name = "Unknown Item";
        }
        return this;
    }

    serialize() {
        return Buffer.concat([
            BufferApi.intToBuffer(this.id, 4),
            BufferApi.intToBuffer(this.item.id, 3),
            BufferApi.intToBuffer(this.item.count, 1)
        ]);
    }
}