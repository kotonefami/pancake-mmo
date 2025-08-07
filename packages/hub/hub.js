// Pancake Hub Server

const Config = {
  Port: 7900,
  Key: "/etc/letsencrypt/live/hub.pancake.kotone-fami.com/privkey.pem",
  Cert: "/etc/letsencrypt/live/hub.pancake.kotone-fami.com/fullchain.pem",
  SQL: {
      host: "localhost",
      port: 3301,
      user: "pancake",
      password: "P#an0ca#ke-ROlike",
      database: "pancake"
  },
  Servers: [
    {name: "Ichigo", address: "ichigo.pancake.kotone-fami.com:7901"},
    {name: "Mikan", address: "mikan.pancake.kotone-fami.com:7902"},
    {name: "Momo", address: "momo.pancake.kotone-fami.com:7903"}
  ]
};
var permitIp = [];

const fs = require("fs");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const path = require("path");
const dns = require("dns").promises;

function count(str) {
  let len = 0;
  for (let i = 0; i < str.length; i++) {
    (str[i].match(/[ -~]/)) ? len += 1 : len += 2;
  }
  return len;
}
async function hashpass(password) {
    let salt = await bcrypt.genSalt(10);
    let hashed = await bcrypt.hash(password, salt);
    return hashed;
}
async function verifypass(passA, passB) {
  let pwcheck = await bcrypt.compare(passA, passB);
  return pwcheck;
}
function gentoken() {
  try {
    return crypto.createHash('md5').update(crypto.randomBytes(256)).digest('hex');
  } catch (ex) {
    console.warn("WARN: Not enough entropy");
    return crypto.createHash('md5').update(Math.floor(Math.random() * 10000000).toString()).digest('hex');
  }
}
async function sqlQuery(query, placeholder = []) {
    return new Promise((resolve, reject) => {
        sqlPool.query(query, placeholder, (error, results) => {
            if (error) {
                reject(error);
            } else {
                resolve(results);
            }
        });
    });
}

async function accountGetById(id) {
    return (await sqlQuery("select * from accounts where id = ?", [id]))[0];
}
async function accountGetByName(name) {
    return (await sqlQuery("select * from accounts where name = ?", [name]))[0];
}

const httpSrv = require("https").createServer({
    key: fs.readFileSync(Config.Key),
    cert: fs.readFileSync(Config.Cert)
}, function (req, res) {
    const address = (req.socket.remoteAddress.startsWith("::ffff:") ? req.socket.remoteAddress.slice(7) : req.socket.remoteAddress) + ":" + req.socket.remotePort;

    if (!("user-agent" in req.headers) || "user-agent" in req.headers && !req.headers["user-agent"].startsWith("PancakeCli")) {
        res.writeHead(403);
        res.end();
    } else {
        console.log("\x1b[38;5;82m" + address, ":", req.method, req.url + "\x1b[0m");
        if (req.method == "GET" && req.url == "/hub-server") {
            // TODO: What's this?
            res.writeHead(200);
            res.write("");
            res.end();
        } else if (req.method === "GET" && req.url === "/updates/info") {
            res.writeHead(200, {"Content-Type": "application/json"});
            res.write(fs.readFileSync(path.join("web", "updates", "update-info.json")));
            res.end();
        } else if (req.method === "GET" && req.url === "/updates/log") {
            res.writeHead(200, {"Content-Type": "text/plain; charset=UTF-8"});
            res.write(fs.readFileSync(path.join("web", "updates", "update-log.txt")));
            res.end();
        } else if (req.method === "GET" && req.url.startsWith("/updates/")) {
            var updateFilePath = path.join("web", "updates", "files", req.url.replace(/^\/updates\//g, ""));
            if (fs.existsSync(updateFilePath)) {
                var updateFileBody = fs.readFileSync(updateFilePath);
                res.writeHead(200, {"Content-Length": updateFileBody.length});
                res.write(updateFileBody);
                res.end();
            } else {
                res.writeHead(404);
                res.end();
            }
        } else if (req.method === "POST" && req.url === "/policy-report") {
            req.on('data', function(chunk) {
                try {
                    console.log(JSON.parse(chunk.toString()));
                } catch (e) {
                    // PASS
                }
                res.writeHead(200);
                res.end();
            });
        } else {
            res.writeHead(404);
            res.end();
        }
    }
});
const wsSrv = new (require("ws").WebSocketServer)({server: httpSrv});

const sqlPool = require("mysql").createPool(Config.SQL);

wsSrv.on('connection', (conn, req) => {

    var address = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    address = (address.startsWith("::ffff:") ? address.slice(7) : address);

    conn.on('message', async (data) => {
        var message = data.toString().split(";");
        if (message[0] == "a") {
            var _serversStrList = [];
            for (var i = 0; i < Config.Servers.length; i++) {
                _serversStrList.push(Config.Servers[i].name + "," + Config.Servers[i].address + "");
            }
            conn.send('a;' + _serversStrList.join(";"));
        } else if (message[0] == "b") {
            if (message.length !== 3) {
                conn.send('z;0');
                return;
            }
            if (count(message[1]) > 16 || count(message[1]) < 2) {
                conn.send('b;2;' + message[1]);
                return;
            }
            if (await accountGetByName(message[1]) !== undefined) {
                conn.send('b;1;' + message[1]);
                return;
            }
            var id = (await sqlQuery('select max(id) as max from accounts'))[0].max + 1;
            var expire = new Date();
            expire.setMinutes(expire.getMinutes() + 5);
            var token = gentoken();
            var user_key = gentoken();
            await sqlQuery('insert into tokens set ?', {id: id, name: message[1], token: token, user_key: user_key, expire: expire});
            await sqlQuery('insert into accounts set ?', {id: id, name: message[1], created_at: new Date(), password: await hashpass(message[2]), last_login: new Date(), last_ip: address, permission: 0});
            conn.send('b;0;' + message[1] + ';' + token + ';' + user_key);
        } else if (message[0] == "c") {
            if (message.length !== 3) {
                conn.send('z;0');
                return;
            }
            var account = await accountGetByName(message[1]);
            console.log(account);
            if (account !== {} && !await verifypass(message[2], account.password)) {
                conn.send('c;1');
                return;
            }
            var expire = new Date();
            expire.setMinutes(expire.getMinutes() + 2);
            var token = gentoken();
            var user_key = gentoken();
            await sqlQuery('insert into tokens set ?', {userid: account.id, username: message[1], token: token, user_key: user_key, expire: expire});
            await sqlQuery('update accounts set last_login = now(), last_ip = ? where id = ?', [address, account.id]);
            conn.send('c;0;' + token + ';' + user_key);
        } else if (message[0] == "d") {
            if (!(permitIp.includes(address) && message.length === 2)) {
                conn.send('z;0');
                return;
            }
            var matchedToken = await sqlQuery('select * from tokens where used = 0 and expire > now() and token = ?', [message[1]]);
            if (matchedToken.length !== 1) {
                conn.send('d;1');
                return;
            }
            await sqlQuery('update tokens set used = 1 where token = ?', [message[1]]);
            var account = await accountGetById(matchedToken[0].userid);
            conn.send('d;0;' + account.name + ';' + matchedToken[0].user_key + ';' + account.id + ';' + account.permission);
        }
    });
});

httpSrv.listen(Config.Port);

process.title = "PancakeHub";

console.log("\033[38;5;188m[ \033[1m\033[38;5;222mPan\033[38;5;230mcake\x1b[0m \033[38;5;50mHub \033[38;5;188m]\033[0m");

(async function() {
    for (var server of Config.Servers) {
        permitIp.push(await dns.resolve(server.address.replace(/:\d{4,5}/g, "")));
    }
    permitIp = [...new Set(permitIp.flat())];
})();
