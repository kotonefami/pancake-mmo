export default class Item {
    constructor(id, amount) {
        this.id = id;
        this.amount = amount;
    }

    attach(db) {
        if (this.id.toString() in db) {
            var data_db = db[this.id.toString()];
            this.name = data_db.name;
            this.description = data_db.description;
            this.weight = data_db.weight;
            this.type = data_db.type;
            this.price = data_db.price;
            this.require_level = data_db.require_level;
            this.use = data_db.use;
            this.equip = data_db.equip;
        } else {
            this.name = "Unknown Item";
        }
        return this;
    }
}
