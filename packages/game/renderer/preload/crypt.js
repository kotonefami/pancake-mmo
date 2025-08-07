const crypto = require('crypto');

module.exports = {
    encrypt: function(value, key, iv, algorithm = "aes-256-cbc") {
        const cipher = crypto.createCipheriv(algorithm, key, iv);
        return Buffer.concat([cipher.update(value), cipher.final()]);
    },
    decrypt: function(value, key, iv, algorithm = "aes-256-cbc") {
        const decipher = crypto.createDecipheriv(algorithm, key, iv);
        return Buffer.concat([decipher.update(value), decipher.final()]);
    },
    sha256: function(value) {
        return crypto.createHash("sha256").update(value).digest();
    },
    xor: function(value, key) {
        var buffer = Buffer.alloc(value.length);

        for (var i = 0; i < value.length; i++) {
            buffer[i] = value[i] ^ key[i % key.length];
        }

        return buffer;
    }
};
