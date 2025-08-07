import Entity from "../entity.js";

import BaseAI from "./0_base.js";

export default class SexualAI extends BaseAI {
    constructor(mob) {
        super(mob);

        this.isCopulating = false;

        this.mob.on("tick", server => {
            if (!this.isCopulating) {
                var nearEntity = null;
                nearEntity = this.mob.getNearEntity(server.getMobs(), 16, e => e.type.includes("lamie"));
                if (!nearEntity) {
                    nearEntity = this.mob.getNearEntity(server.getEntities(), 4);
                }
                if (nearEntity) {
                    this.mob.attack_to = nearEntity;
                    if (this.mob.attack_to.type.includes("lamie")) {
                        this.isCopulating = true;
                    }
                }
            }

            if (this.mob.attack_to) {
                if (this.isCopulating) {
                    this.mob.attack_to.effect.bound = true;
                    this.mob.attack_to.teleport(this.mob.x, this.mob.z);
                    this.mob.addExp(this.mob.attack_to.subExp(this.mob.level * 10));
                    this.mob.addHp(this.mob.attack_to.subSp(Math.floor(this.mob.level / 5)) * 10);
                    this.mob.addHp(this.mob.attack(this.mob.attack_to, false));
                } else {
                    this.mob.attack(this.mob.attack_to);
                }
            } else {
                // random move...
            }
        });
        this.mob.on("damage", target => {
            console.log("Sexualthis.mob: Damaged");
        });
    }
}