export default class Vector2 {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }

    add(x, y) {
        if (y !== undefined) {
            this.x += x;
            this.y += y;
        } else {
            this.x += x.x;
            this.y += x.y;
        }
        return this;
    }
    sub(x, y) {
        if (y !== undefined) {
            this.x -= x;
            this.y -= y;
        } else {
            this.x -= x.x;
            this.y -= x.y;
        }
        return this;
    }
    multiply(x, y) {
        if (y !== undefined) {
            this.x *= x;
            this.y *= y;
        } else {
            this.x *= x.x;
            this.y *= x.y;
        }
        return this;
    }
    divide(x, y) {
        if (y !== undefined) {
            this.x /= x;
            this.y /= y;
        } else {
            this.x /= x.x;
            this.y /= x.y;
        }
        return this;
    }
    multiplyScalar(scalar) {
        this.x *= scalar;
        this.y *= scalar;
        return this;
    }
    divideScalar(scalar) {
        return this.multiplyScalar(1 / scalar);
    }

    clone() {
        return new this.constructor(this.x, this.y);
    }
    copy(v) {
        this.x = v.x;
        this.y = v.y;
        return this;
    }

    floor() {
        this.x = Math.floor(this.x);
        this.y = Math.floor(this.y);
        return this;
    }
    ceil() {
        this.x = Math.ceil(this.x);
        this.y = Math.ceil(this.y);
        return this;
    }
    round() {
        this.x = Math.round(this.x);
        this.y = Math.round(this.y);
        return this;
    }
    equals(v) {
        return v.x === this.x && v.y === this.y;
    }

    distanceTo(v) {
        return Math.sqrt(this.distanceToSquared(v));
    }
    distanceToSquared(v) {
        const dx = this.x - v.x;
        const dy = this.y - v.y;
        return dx * dx + dy * dy;
    }
    length() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }
    normalize() {
        return this.divideScalar(this.length() || 1);
    }
}