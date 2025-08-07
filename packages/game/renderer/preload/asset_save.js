const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const glob = require("glob");
const zlib = require("zlib");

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
    return value.map((v, i) => v ^ key[i % key.length]);
}
function UInt16BEToBuffer(value) {
    const buf = Buffer.alloc(2);
    buf.writeUInt16BE(value, 0);
    return buf;
}
function UInt32BEToBuffer(value) {
    const buf = Buffer.alloc(4);
    buf.writeUInt32BE(value, 0);
    return buf;
}
function appendLength(value) {
    return Buffer.concat([Buffer.from([value.length]), value]);
}
async function asyncGlob(pattern, options = {}) {
    return new Promise((resolve, reject) => {
        glob(pattern, options, (err, files) => {
            if (err) reject(err);
            resolve(files);
        })
    });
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
function sizeFormat(size) {
    if (size < 1024) {
        return (Math.floor(size * 100) / 100).toString() + " Bytes";
    } else if (size < 1024 ** 2) {
        return (Math.floor((size / 1024) * 100) / 100).toString() + " KiB";
    } else if (size < 1024 ** 3) {
        return (Math.floor((size / 1024 ** 2) * 100) / 100).toString() + " MiB";
    } else if (size < 1024 ** 4) {
        return (Math.floor((size / 1024 ** 3) * 100) / 100).toString() + " GiB";
    } else if (size < 1024 ** 5) {
        return (Math.floor((size / 1024 ** 4) * 100) / 100).toString() + " TiB";
    } else if (size < 1024 ** 6) {
        return (Math.floor((size / 1024 ** 5) * 100) / 100).toString() + " PiB";
    } else if (size < 1024 ** 7) {
        return (Math.floor((size / 1024 ** 6) * 100) / 100).toString() + " EiB";
    } else if (size < 1024 ** 8) {
        return (Math.floor((size / 1024 ** 7) * 100) / 100).toString() + " ZiB";
    } else if (size < 1024 ** 9) {
        return (Math.floor((size / 1024 ** 8) * 100) / 100).toString() + " YiB";
    } else {
        return "";
    }
}

const keyA = Buffer.from([0xcd, 0x8b, 0x59, 0xf8, 0xee, 0x61, 0x65, 0xfe, 0x1f, 0x7f, 0x5f, 0xb2, 0x17, 0xdc, 0x61, 0xca, 0x34, 0x24, 0x3b, 0x50, 0x4d, 0x84, 0x7c, 0xb9, 0x66, 0x33, 0xb7, 0xa8, 0xd1, 0xb7, 0xcc, 0x9a]);
const keyB = Buffer.from([0x19, 0xeb, 0x1b, 0x92, 0xb0, 0xb1, 0x21, 0x50, 0x6d, 0x73, 0xad, 0x6b, 0x75, 0xe8, 0x05, 0x13, 0xab, 0xe7, 0x17, 0xf9, 0xc1, 0xba, 0xea, 0x62, 0xfc, 0x9a, 0x2f, 0x28, 0xdb, 0xe0, 0x28, 0x87]);

(async function(contentPath, outputPath) {
    const keyC = crypto.randomBytes(32);
    const keyD = crypto.randomBytes(32);

    const iv = xor(sha256(keyB), sha256(keyC)).subarray(0, 16);
    const key = sha256(xor(keyB, keyD));

    const currentDir = process.cwd();
    process.chdir(contentPath);

    const tempFolder = await fs.promises.mkdtemp(path.join(os.tmpdir(), "com.kotone-fami.pancake.asset-builder"));

    var encryptedFileCursor = 0;
    var recordBuffer = [];

    var fileCount = 0;
    var assetSize = 0;
    var compressedAssetSize = 0;

    for (const file of await asyncGlob("**/*")) {
        // フォーマット上、ディレクトリ情報は保持しない
        if ((await fs.promises.stat(file)).isDirectory()) continue;

        console.log(`Packing ${file}`);

        const fileStat = await fs.promises.stat(file);
        const fileKey = crypto.randomBytes(32);
        var fileContent = await fs.promises.readFile(file);

        // JSONである場合、minifyする
        if (file.endsWith(".json")) {
            fileContent = JSON.stringify(JSON.parse(fileContent));
        }
        assetSize += fileContent.length;

        // ファイルコンテンツを圧縮する
        const compressedFileContent = await gzip(fileContent);
        compressedAssetSize += compressedFileContent.length;

        // ファイルコンテンツを暗号化する
        const encryptedFileBuffer = xor(compressedFileContent, xor(xor(keyA, keyC), fileKey));

        // 一時フォルダに保存（メモリ上に保存すると、アセットサイズが大きいときに大変なことになるから）
        await fs.promises.writeFile(path.join(tempFolder, fileCount.toString().padStart(8, "0") + ".bin"), encryptedFileBuffer);

        // レコードにファイル情報を追加
        recordBuffer.push(
            appendLength(Buffer.from(file)),
            fileKey,
            UInt32BEToBuffer(encryptedFileCursor),
            UInt32BEToBuffer(encryptedFileBuffer.length),
            UInt32BEToBuffer(Math.floor(fileStat.birthtimeMs / 1000)),
            UInt32BEToBuffer(Math.floor(fileStat.mtimeMs / 1000))
        );

        encryptedFileCursor += encryptedFileBuffer.length;
        fileCount++;
    }

    // AESでレコード情報を暗号化
    const encryptedRecord = encrypt(Buffer.concat(recordBuffer), key, iv);

    // レコード情報を書き込む
    var outputStream = fs.createWriteStream(currentDir + "/" + outputPath);
    outputStream.write(Buffer.concat([
        Buffer.from([0xFE, 0xAF, 0x00, 0x00]),
        keyC,
        keyD,
        UInt16BEToBuffer(encryptedRecord.length / 16),
        encryptedRecord
    ]));

    // 暗号化されたファイルを書き込む
    for (const file of await asyncGlob(tempFolder + "/*")) {
        for await (const chunk of fs.createReadStream(file)) {
            await new Promise((resolve, reject) => {
                outputStream.write(chunk, resolve);
            });
        }
    }

    outputStream.end();

    await fs.promises.rm(tempFolder, {recursive: true});

    console.log(`${fileCount} files packed.`);
    console.log(`Compression ratio is ${Math.floor(compressedAssetSize / assetSize * 10000) / 100}% (${sizeFormat(assetSize)} -> ${sizeFormat(compressedAssetSize)}).`);
})("../../assets/main", "result.bin");