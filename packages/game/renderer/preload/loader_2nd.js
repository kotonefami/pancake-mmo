// 描き終わったら抽出されにくいようにpreload.jsに埋め込んで

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const BufferApi = require("./buffer.js");
const zlib = require("zlib");

const keyA = Buffer.from([0xcd, 0x8b, 0x59, 0xf8, 0xee, 0x61, 0x65, 0xfe, 0x1f, 0x7f, 0x5f, 0xb2, 0x17, 0xdc, 0x61, 0xca, 0x34, 0x24, 0x3b, 0x50, 0x4d, 0x84, 0x7c, 0xb9, 0x66, 0x33, 0xb7, 0xa8, 0xd1, 0xb7, 0xcc, 0x9a])
const keyB = Buffer.from([0x19, 0xeb, 0x1b, 0x92, 0xb0, 0xb1, 0x21, 0x50, 0x6d, 0x73, 0xad, 0x6b, 0x75, 0xe8, 0x05, 0x13, 0xab, 0xe7, 0x17, 0xf9, 0xc1, 0xba, 0xea, 0x62, 0xfc, 0x9a, 0x2f, 0x28, 0xdb, 0xe0, 0x28, 0x87])

var assetRecordCaches = {};

async function readShard(filePath, startPos, count) {
    return new Promise((resolve, reject) => {
        fs.open(filePath, "r", (err, fd) => {
            if (err) reject(err);
            let buf = Buffer.alloc(count);
            fs.read(fd, buf, 0, count, startPos, (err, bytesRead, buffer) => {
                if (err) reject(err);
                fs.close(fd, (err) => {
                    if (err) reject(err);
                    resolve(buffer);
                });
            });
        }); 
    });
}
function encrypt(value, key, iv, algorithm = "aes-256-cbc") {
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    return Buffer.concat([cipher.update(value), cipher.final()]);
}
function decrypt(value, key, iv, algorithm = "aes-256-cbc") {
    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    return Buffer.concat([decipher.update(value), decipher.final()]);
}
function sha256(value) {
    return crypto.createHash("sha256").update(value).digest();
}
function xor(value, key) {
    var buffer = Buffer.alloc(value.length);

    for (var i = 0; i < value.length; i++) {
        buffer[i] = value[i] ^ key[i % key.length];
    }

    return buffer;
}
async function gzip(content) {
    return new Promise((resolve, reject) => {
        zlib.gzip(content, function (err, binary) {
            if (err) reject(err);
            resolve(binary);
        });
    });
}
async function gunzip(content) {
    return new Promise((resolve, reject) => {
        zlib.gunzip(content, function (err, binary) {
            if (err) reject(err);
            resolve(binary);
        });
    });
}

class Asset {
    constructor(filePath) {
        this.version = 0;
        this.algorithm = 0;
        this.keyC = null;
        this.keyD = null;
        this.startPosition = 0;
        this.records = {};
        this.filePath = filePath;

        this.isLoaded = false;
    }

    async load() {
        var header = await readShard(this.filePath, 0, 72);
        if (!header.slice(0, 2).equals(Buffer.from([0xFE, 0xAF]))) {
            throw new Error("This is not Pancake Asset Format.");
        };

        if (header[2] === 0x00) {
            const keyC = header.slice(4, 36);
            const keyD = header.slice(36, 68);

            const iv = xor(sha256(keyB), sha256(keyC)).slice(0, 16);
            const key = sha256(xor(keyB, keyD));

            // console.log("Key A: " + keyA.toString("hex"));
            // console.log("Key B: " + keyB.toString("hex"));
            // console.log("Key C: " + keyC.toString("hex"));
            // console.log("Key D: " + keyD.toString("hex"));
            // console.log("Record Key:", key.toString("hex"));
            // console.log("Record IV:", iv.toString("hex"));

            const recordBufferLength = header.readUInt16BE(68) * 16;
            const recordBuffer = decrypt(await readShard(this.filePath, 70, recordBufferLength), key, iv);

            var recordCursor = 0;
            // バッファをカーソルから count 分取得
            function getBuffer(count) {
                var buffer = BufferApi.splice(recordBuffer, recordCursor, count);
                recordCursor += count;
                return buffer;
            }
            // バッファの長さをカーソルから lengthOfLength 分取得し、取得した数値分取得
            function getBufferWithLength(lengthOfLength = 1, lengthCallback = length => length) {
                var length = BufferApi.splice(recordBuffer, recordCursor, lengthOfLength);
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
                recordCursor += lengthOfLength;
                return getBuffer(lengthCallback(lengthInt));
            }

            var records = {};
            while (true) {
                try {
                    var nameLength = 0;

                    const recordRowRaw = getBufferWithLength(1, length => {
                        nameLength = length;
                        return length + 48;
                    });
                    if (recordRowRaw.length === 0) break;

                    records[recordRowRaw.slice(0, nameLength).toString()] = {
                        fileKey: recordRowRaw.slice(nameLength, nameLength + 32),
                        startPos: recordRowRaw.slice(nameLength + 32, nameLength + 32 + 4).readUInt32BE(),
                        compressedSize: recordRowRaw.slice(nameLength + 32 + 4, nameLength + 32 + 4 + 4).readUInt32BE(),
                        birthTime: new Date((recordRowRaw.slice(nameLength + 32 + 4 + 4, nameLength + 32 + 4 + 4 + 4).readUInt32BE()) * 1000),
                        modifyTime: new Date((recordRowRaw.slice(nameLength + 32 + 4 + 4 + 4, nameLength + 32 + 4 + 4 + 4 + 4).readUInt32BE()) * 1000)
                    };
                } catch {
                    break;
                }
            }

            this.version = header[2];
            this.algorithm = header[3];
            this.keyC = keyC;
            this.keyD = keyD;
            this.startPosition = 70 + recordBufferLength;
            this.records = records;
            this.isLoaded = true;
        } else {
            throw new Error("Unknown PAAF version: " + header[2]);
        }
        return this;
    }

    exist(path) {
        if (!this.isLoaded) throw new Error("Asset records is not loaded.");
        return path in this.records;
    }
    list(path) {
        if (!this.isLoaded) throw new Error("Asset records is not loaded.");
        if (path === "") {
            return Object.keys(this.records);
        } else {
            var path_ = path;
            if (!path_.endsWith("/")) path_ += "/";
            return Object.keys(this.records).filter(p => p.startsWith(path_));
        }
    }
    async read(path) {
        if (!this.exist(path)) return null;
        var rawContent = await readShard(this.filePath, this.startPosition + this.records[path].startPos, this.records[path].compressedSize);
        var decryptedContent = xor(rawContent, xor(xor(keyA, this.keyC), this.records[path].fileKey));
        return await gunzip(decryptedContent);
    }
}

(async function() {
    var asset = new Asset("/Users/fami/Documents/Kotonone/Pancake/renderer/preload/result.bin");
    await asset.load();
    console.log((await asset.read("credit.json")).toString());
})();