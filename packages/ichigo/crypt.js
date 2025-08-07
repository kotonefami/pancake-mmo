import { createCipheriv, createDecipheriv } from "crypto";

export default {
    encrypt: function(value, key, iv) {
        let cipher = createCipheriv("aes-256-cbc", key, iv);
        let encrypted = cipher.update(value);

        encrypted = Buffer.concat([encrypted, cipher.final()]);

        return encrypted;
    },
    decrypt: function(value, key, iv) {
        let decipher = createDecipheriv("aes-256-cbc", key, iv);
        let decrypted = decipher.update(value);

        decrypted = Buffer.concat([decrypted, decipher.final()]);

        return decrypted;
    }
}