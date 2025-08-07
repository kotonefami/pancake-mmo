const fs = require("fs").promises;
const zlib = require('zlib');
const BufferApi = require("../buffer.js");

const LIBRARY_VERSION = 0x00;
const MAGIC_NUMBER = Buffer.from([0xFE, 0xCA]);
const LATEST_PAMF_VERSION = 0x00;
const MAP_SIZE = 256; // 8の倍数

async function gzip(content) {
    return new Promise((resolve, reject) => {
        zlib.gzip(content, (err, binary) => {
            if (err) {
                reject(err);
            } else {
                resolve(binary);
            }
        });
    });
}
async function gunzip(content) {
    return new Promise((resolve, reject) => {
        zlib.gunzip(content, (err, binary) => {
            if (err) {
                reject(err);
            } else {
                resolve(binary);
            }
        });
    });
}

class Map {
    constructor() {
        this.id = 0;
        this.bgmId = 0;
        this.version = LATEST_PAMF_VERSION;
        this.name = "無題のマップ";
        this.objData = "";
        this.mtlData = "";
        this.entryData = [];
        this.floorObjects = [];
    }

    async loadFromBuffer(data) {
        if (!BufferApi.splice(data, 0, 2).equals(MAGIC_NUMBER)) throw new Error("This is not Pancake Map Format.");
        this.version = data[2];
        if (this.version === 0x00) {
            this.bgmId = data[3];
            this.id = BufferApi.bufferToInt(BufferApi.splice(data, 4, 2));
            this.name = BufferApi.bufferToStr(BufferApi.splice(data, 6, 30));

            var objDataLength = BufferApi.bufferToInt(BufferApi.splice(data, 36, 2));
            this.objData = BufferApi.bufferToStr(await gunzip(BufferApi.splice(data, 38, objDataLength)));

            var mtlDataLength = BufferApi.bufferToInt(BufferApi.splice(data, 36 + 2 + objDataLength, 2));
            this.mtlData = BufferApi.bufferToStr(await gunzip(BufferApi.splice(data, 38 + 2 + objDataLength, mtlDataLength)));

            var entryDataLength = BufferApi.bufferToInt(BufferApi.splice(data, 36 + 2 + objDataLength + 2 + mtlDataLength, 2));
            this.entryData = [];
            var entryDataRow = [];
            for (var byte of await gunzip(BufferApi.splice(data, 38 + 2 + objDataLength + 2 + mtlDataLength, entryDataLength))) {
                entryDataRow = entryDataRow.concat(BufferApi.intToBin(byte).map(bin => bin === 1));
                if (entryDataRow.length === MAP_SIZE) {
                    this.entryData.push(entryDataRow);
                    entryDataRow = [];
                }
            }

            var floorObjectsLength = BufferApi.bufferToInt(BufferApi.splice(data, 36 + 2 + objDataLength + 2 + mtlDataLength + 2 + entryDataLength, 2));
            this.floorObjects = BufferApi.splice(data, 38 + 2 + objDataLength + 2 + mtlDataLength + 2 + entryDataLength, floorObjectsLength).toString().split(",");
        } else {
            throw new Error("Unknown PAMF version: " + this.version);
        }
        return this;
    }
    async loadFromFile(path) {
        return await this.loadFromBuffer(await fs.readFile(path));
    }

    async saveAsBuffer(saveVersion = LATEST_PAMF_VERSION) {
        var data = null;

        if (saveVersion === 0x00) {
            var objDataCompressed = await gzip(this.objData);
            var mtlDataCompressed = await gzip(this.mtlData);

            var entryDataHex = [];
            this.entryData.forEach(row => {
                // binToBuffer を使用すると、parseIntした時に巨大な数値になりすぎて正しく変換できないので、1byte（8bit）ごとに分割して配列に入れる。
                // そうすると Buffer.from ですぐに変換できるから楽。
                var rowBinaryString = row.map(bit => bit ? 1 : 0).join("");
                for (var i = 0; i < rowBinaryString.length / 8; i++) {
                    entryDataHex.push(parseInt(rowBinaryString.slice(i * 8, i * 8 + 8), 2));
                }
            });
            var entryDataCompressed = await gzip(Buffer.from(entryDataHex));

            var floorObjectsJoined = this.floorObjects.join(",");

            return Buffer.concat([
                MAGIC_NUMBER,
                Buffer.from([saveVersion, this.bgmId]),
                BufferApi.intToBuffer(this.id, 2),
                BufferApi.strToBuffer(this.name, 30),
                BufferApi.intToBuffer(objDataCompressed.length, 2),
                objDataCompressed,
                BufferApi.intToBuffer(mtlDataCompressed.length, 2),
                mtlDataCompressed,
                BufferApi.intToBuffer(entryDataCompressed.length, 2),
                entryDataCompressed,
                BufferApi.intToBuffer(floorObjectsJoined.length, 2),
                Buffer.from(floorObjectsJoined)
            ]);
        } else {
            throw new Error("Unsupported PAMF version: " + saveVersion);
        }
    }
    async saveAsFile(path) {
        return await fs.writeFile(path, await this.saveAsBuffer());
    }
}

module.exports = Map;
