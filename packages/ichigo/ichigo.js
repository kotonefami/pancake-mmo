// Pancake Ichigo Server
// Made by Node.js - Project starts at 2021-09

'use strict';

import GameObject from "./entity/object.js";
import Entity from "./entity/entity.js";
import Mob from "./entity/mob.js";
import Server from "./server.js";

import LoggerApi from "./logger.js";

const log = LoggerApi.log;
const overwriteLog = LoggerApi.overwriteLog;
const warn = LoggerApi.warn;
const overwriteWarn = LoggerApi.overwriteWarn;
const error = LoggerApi.error;
const overwriteError = LoggerApi.overwriteError;

const server = new Server({
    port: 7901,
    sql: {
        host: "localhost",
        port: 3301,
        user: "pancake_ichigo",
        password: "P#an0ca#ke-ROlike",
        database: "pancake_ichigo"
    },
    hub: "hub.pancake.kotone-fami.com:7900",
    tps: 5,
    process_range: 20,
    destroy_duration: 60
});

//////////////////////////////////////////////////

process.title = "PancakeIchigo";

console.log("\x1b[38;5;188m[ \x1b[1m\x1b[38;5;222mPan\x1b[38;5;230mcake\x1b[0m \x1b[38;5;203mIchigo \x1b[38;5;188m]\x1b[0m");

(async function() {
    await server.start();

    // server.add(new Mob(server, 0)); // Lamie
    // server.add(new Mob(server, 1)); // Lamirie
    // server.add(new Mob(server, 10)); // Rayth
})();
