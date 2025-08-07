import { readFile } from "fs/promises";
import { gzip, gunzip } from "zlib";

import BufferApi from "../buffer.js";

const LIBRARY_VERSION = 0x01;
const LOAD_SUPPORTED_PAMF_VERSIONS = [0x00, 0x01];
const SAVE_SUPPORTED_PAMF_VERSIONS = [0x00];
const MAGIC_NUMBER = Buffer.from([0xFE, 0xCA]);
const MAP_SIZE = 256; // 8の倍数

const TEMPERATURE_COLD = 0b00; // 寒帯
const TEMPERATURE_COOL = 0b01; // 冷帯
const TEMPERATURE_WARM = 0b10; // 温帯
const TEMPERATURE_HOT = 0b11; // 熱帯

async function gzipPromise(content) {
    return new Promise((resolve, reject) => {
        gzip(content, (err, binary) => {
            if (err) {
                reject(err);
            } else {
                resolve(binary);
            }
        });
    });
}
async function gunzipPromise(content) {
    return new Promise((resolve, reject) => {
        gunzip(content, (err, binary) => {
            if (err) {
                reject(err);
            } else {
                resolve(binary);
            }
        });
    });
}

export default class Map {
    constructor() {
        this.id = 0;
        this.bgmId = 0;
        this.version = SAVE_SUPPORTED_PAMF_VERSIONS[SAVE_SUPPORTED_PAMF_VERSIONS.length - 1];
        this.name = "無題のマップ";
        this.objData = "";
        this.mtlData = "";
        this.entryData = [];
        this.floorObjects = [];

        this.generalBgmId = 255;
        this.bgm = [

        ];
        this.climatic = TEMPERATURE_WARM;
        this.weatherFlag = {
            clear: true,
            sunny: true,
            cloudy: true,
            lightRain: true,
            rain: true,
            thunder: true,
            windy: true,
            snowy: true
        };
        this.fixTime = null;
        this.isIndoor = false;
        this.permitShowMinimap = true;
        this.permitUserTeleport = true;
    }

    async loadFromBuffer(data) {
        var cursor = 0;
        // バッファをカーソルから count 分取得
        function getBuffer(count) {
            var buffer = BufferApi.splice(data, cursor, count);
            cursor += count;
            return buffer;
        }
        // バッファの長さをカーソルから lengthOfLength 分取得し、取得した数値分取得
        function getBufferWithLength(lengthOfLength = 1, lengthCallback = length => length) {
            var length = BufferApi.splice(data, cursor, lengthOfLength);
            var lengthInt = 0;
            if (lengthOfLength === 1) {
                lengthInt = length.readUInt8();
            } else if (lengthOfLength === 2) {
                lengthInt = length.readUInt16BE();
            } else if (lengthOfLength === 3) {
                lengthInt = length.readUInt32BE();
            } else {
                lengthInt = BufferApi.bufferToInt(length);
            }
            cursor += lengthOfLength;
            return getBuffer(lengthCallback(lengthInt));
        }

        if (!getBuffer(2).equals(MAGIC_NUMBER)) throw new Error("This is not Pancake Map Format.");
        this.version = getBuffer(1).readUInt8();
        if (!LOAD_SUPPORTED_PAMF_VERSIONS.includes(this.version)) throw new Error("Unknown PAMF version: " + this.version);

        try {
            if (this.version === 0x00) {
                this.bgmId = getBuffer(1).readUInt8();
                this.id = getBuffer(2).readUInt16BE();
                this.name = BufferApi.bufferToStr(getBuffer(30));
            } else if (this.version === 0x01) {
                this.id = getBuffer(2).readUInt16BE();
                this.name = BufferApi.bufferToStr(getBufferWithLength(2));
            }

            this.objData = BufferApi.bufferToStr(await gunzipPromise(getBufferWithLength(2)));
            this.mtlData = BufferApi.bufferToStr(await gunzipPromise(getBufferWithLength(2)));

            this.entryData = [];
            var entryDataRow = [];
            for (var byte of await gunzipPromise(getBufferWithLength(2))) {
                entryDataRow = entryDataRow.concat(BufferApi.intToBin(byte).map(bin => bin === 1));
                if (entryDataRow.length === MAP_SIZE) {
                    this.entryData.push(entryDataRow);
                    entryDataRow = [];
                }
            }

            this.floorObjects = BufferApi.bufferToStr(getBufferWithLength(2)).split(",");

        } catch (e) {
            if (e.toString().includes("RangeError")) {
                throw new Error("This is not Pancake Map Format.");
            } else {
                throw e;
            }
        }
        return this;
    }
    async loadFromFile(path) {
        return await this.loadFromBuffer(await readFile(path));
    }

    async saveAsBuffer(saveVersion = SAVE_SUPPORTED_PAMF_VERSIONS[SAVE_SUPPORTED_PAMF_VERSIONS.length - 1]) {
        if (saveVersion === 0x00) {
            var objDataCompressed = await gzipPromise(this.objData);
            var mtlDataCompressed = await gzipPromise(this.mtlData);

            var entryDataHex = [];
            this.entryData.forEach(row => {
                // binToBuffer を使用すると、parseIntした時に巨大な数値になりすぎて正しく変換できないので、1byte（8bit）ごとに分割して配列に入れる。
                // そうすると Buffer.from ですぐに変換できるから楽。
                var rowBinaryString = row.map(bit => bit ? 1 : 0).join("");
                for (var i = 0; i < rowBinaryString.length / 8; i++) {
                    entryDataHex.push(parseInt(rowBinaryString.slice(i * 8, i * 8 + 8), 2));
                }
            });
            var entryDataCompressed = await gzipPromise(Buffer.from(entryDataHex));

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