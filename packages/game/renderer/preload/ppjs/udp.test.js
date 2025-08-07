import { createSocket } from "dgram";

const lossEmulator = createLossEmulator();
const peer1 = await createPeer("Peer1");
const peer2 = await createPeer("Peer2", peer1);

function createLossEmulator() {
    let isSlowArea = false;
    const intervalId = setInterval(() => {
        if (!isSlowArea) {
            if (Math.random() < 0.4) {
                console.log("----- Entered slow area");
                isSlowArea = true;
            }
        } else {
            if (Math.random() < 0.05) {
                console.log("----- Exited slow area");
                isSlowArea = false;
            }
        }
    }, 2000);
    process.on("SIGINT", () => clearInterval(intervalId));
    return {
        get canRecievePacket() {
            if (!isSlowArea) {
                if (Math.random() < 0.7) return true;
            } else {
                if (Math.random() < 0.05) return true;
            }
            return false;
        }
    }
}

async function createPeer(peerName, pairPeer = null) {
    return new Promise((resolve, reject) => {
        const socket = createSocket("udp6");
        let lastRecievedCount = 0;

        socket.once("listening", () => {
            console.log(socket.address());
            resolve(socket);
        });

        socket.on("message", (message, remote) => {
            // Random packet drop simulate
            if (!lossEmulator.canRecievePacket) return;

            const count = parseInt(message.toString());
            if (count - lastRecievedCount > 1) {
                if (count - lastRecievedCount === 2) {
                    console.log(`[${peerName}] <- [${remote.address}:${remote.port}] - lost a packet! (${count - 1})`);
                } else {
                    console.log(`[${peerName}] <- [${remote.address}:${remote.port}] - lost ${count - lastRecievedCount - 1} packets! (${lastRecievedCount + 1}-${count - 1})`);
                }
            }
            console.log(`[${peerName}] <- [${remote.address}:${remote.port}] - recived a packet! (${count})`);
            lastRecievedCount = count;
        });

        socket.bind(0, "::");

        if (pairPeer) {
            let count = 0;
            const address = pairPeer.address().address;
            const port = pairPeer.address().port;
            const intervalId = setInterval(() => {
                count++;
                const data = Buffer.from(String(count));
                socket.send(data, 0, data.length, port, address, (err, bytes) => {
                    if (err) throw err;
                });
            }, 100);
            process.on("SIGINT", () => clearInterval(intervalId));
        }
        process.on("SIGINT", () => socket.close());
    });
}