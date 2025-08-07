export default class BaseAI {
    constructor(mob) {
        this.mob = mob;

        this.attack_to = null;

        mob.on("tick", () => {
            if (this.attack_to) {
                this.mob.attack(this.attack_to);
                if (this.attack_to.hp == 0)
                    this.attack_to = null;
            }
        });
        mob.on("damage", target => {
            this.attack_to = target;
        });
    }
}