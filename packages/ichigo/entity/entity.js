import "./object.js";

export default class Entity extends Object {
    constructor(server) {
        super(server);

        this.hp = 0;
        this.maxhp = 0;
        this.sp = 0;
        this.maxsp = 0;
        this.level = 1;
        this.exp = 0;
        this.maxexp = 0;

        this.status = {
            str: 1,
            agi: 1,
            vit: 1,
            int: 1,
            dex: 1,
            luk: 1,
        };
        this.substatus = {
            atk: 1,
            def: 1,
            mspd: 1,
            aspd: 1,
        };
        this.effect = {
            // 拘束状態
            bound: false,
        };

        this.sitting = false;
        this.sleeping = false;

        this._events = {
            "tick": [],
            "move": [],
            "teleport": [],
            "attack": [],
            "damage": [],
            "kill": [],
            "die": [],
            "levelup": [],
        }

        this.statusCalc(true);

        this._enableHpRecovery = false;
        this._hpRecoveryTick = 0;
        this._hpRecoveryRemainingTick = 10;
        this._spRecoveryTick = 0;
        this._spRecoveryRemainingTick = 5;

        this.on("tick", server => {
            if (this._enableHpRecovery) {
                this._hpRecoveryTick = server.config.tps * 5;
                if (this._hpRecoveryRemainingTick <= 0) {
                    // hp recovery
                    this._hpRecoveryRemainingTick = this._hpRecoveryTick;
                } else {
                    this._hpRecoveryRemainingTick--;
                }
            }

            this._spRecoveryTick = server.config.tps * 2;
            if (this._spRecoveryRemainingTick <= 0) {
                // sp recovery
                this._spRecoveryRemainingTick = this._spRecoveryTick;
            } else {
                this._spRecoveryRemainingTick--;
            }
        });
    }

    emit(event, value) {
        if (event in this._events) {
            for (var i = 0; i < this._events[event].length; i++) {
                this._events[event][i](value);
            }
        } else {
            throw new Error("Unknown event: " + event);
        }
    }
    on(event, func) {
        if (event in this._events) {
            this._events[event].push(func);
        } else {
            throw new Error("Unknown event: " + event);
        }
    }

    move(x, z) {
        if (this.hp > 0 && !this.effect.bound) {
            this.x = x;
            this.z = z;

            this.emit("move", this);
        }
    }
    teleport(x, z) {
        this.x = x;
        this.z = z;

        this.emit("teleport", this);
    }
    attack(victim, kill = true) {
        if (this.hp > 0 && !this.effect.bound) {
            // dexの適用処理
            // 遠くなると無効に
            var subHp = this.substatus.atk - victim.substatus.def;
            if (subHp < 0) {
                subHp = 0;
            }
            var subbedHp = victim.subHp(subHp);
            this.emit("attack", victim);
            victim.emit("damage", this);
            if (victim.hp == 0) {
                if (kill) {
                    this.emit("kill", victim);
                    victim.emit("die", this);
                    if ("earn_exp" in victim) {
                        this.addExp(victim.maxexp / this.level + victim.exp);
                    }
                } else {
                    victim.addHp(1);
                }
                // プレイヤーキルでの経験値、実装する？
            }
            return subbedHp;
        }
    }
    addHp(hp) {
        if (this.hp + hp > this.maxhp) {
            var addedHp = hp - (this.hp + hp - this.maxhp);
            this.hp = this.maxhp;
            return addedHp;
        } else {
            this.hp += hp;
            return hp;
        }
    }
    subHp(hp) {
        if (this.hp - hp < 0) {
            var subbedHp = hp + (this.hp - hp);
            this.hp = 0;
            return subbedHp;
        } else {
            this.hp -= hp;
            return hp;
        }
    }
    addSp(sp) {
        if (this.sp + sp > this.maxhp) {
            var addedSp = sp - (this.sp + sp - this.maxsp);
            this.sp = this.maxsp;
            return addedSp;
        } else {
            this.sp += sp;
            return sp;
        }
    }
    subSp(sp) {
        if (this.sp - sp < 0) {
            var subbedSp = sp + (this.sp - sp);
            this.sp = 0;
            return subbedSp;
        } else {
            this.sp -= sp;
            return sp;
        }
    }
    addExp(exp) {
        this.exp += exp;
        var isLevelUp = false;
        while (this.exp >= this.maxexp) {
            this.level++;
            this.exp -= this.maxexp;
            this.statusCalc();
            isLevelUp = true;
        }
        if (isLevelUp) {
            this.emit("levelup", this);
        }
        return exp;
        // レベル上限とか...
    }
    subExp(exp) {
        this.exp -= exp;
        while (this.exp < 0 && this.level > 1) {
            this.level--;
            this.statusCalc();
            this.exp += this.maxexp;
        }
        if (this.exp < 0) {
            var subbedExp = exp + this.exp;
            this.exp = 0;
            return subbedExp;
        } else {
            return exp;
        }
    }
    sit() {
        this.sitting = !this.sitting;
        this.sleeping = false;
    }
    sleep() {
        this.sleeping = !this.sleeping;
        this.sitting = false;
    }

    statusCalc(isFullHealed = false) {
        this.maxhp = Math.floor(500 + this.level * 50 + this.status.str * 80 + this.status.vit * 30);
        this.maxsp = Math.floor(500 + this.level * 30 + this.status.int * 70);
        this.maxexp = Math.floor(Math.pow(this.level, 3.6) + this.level);
        if (isFullHealed) {
            this.hp = this.maxhp;
            this.sp = this.maxsp;
        }
    }
}