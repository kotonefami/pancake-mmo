import * as crypto from "node:crypto";

crypto.generateKeyPair("rsa", {
    modulusLength: 2048,
//   publicKeyEncoding: {
//     type: 'spki',
//     format: 'pem',
//   },
//   privateKeyEncoding: {
//     type: 'pkcs8',
//     format: 'pem',
//     cipher: 'aes-256-cbc',
//     passphrase: 'top secret',
//   },
}, (err, publicKey, privateKey) => {
    // Handle errors and use the generated key pair.
    console.log("Public key:", publicKey);
    console.log("Private key:", privateKey);

    const encrypted = crypto.publicEncrypt(publicKey, Buffer.from("Hello!"));
    console.log("Encrypted by public key:", encrypted);

    const decrypted = crypto.privateDecrypt(privateKey, encrypted);
    console.log("Decrypted by private key:", decrypted.toString());

    console.log(privateKey.export({
        type: "pkcs8",
        format: "pem"
    }));
    console.log(publicKey.export({
        type: "spki",
        format: "pem"
    }));

});