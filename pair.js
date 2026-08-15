import express from "express";
import { default as makeWASocket, useMultiFileAuthState, delay } from "@whiskeysockets/baileys";
import pino from "pino";
import fs from "fs";

const router = express.Router();
let sockGlobal = null;

router.post("/", async (req, res) => {
    try {
        let number = req.body.number;
        if(!number) return res.json({error: 'Number danna'});
        if(!number.startsWith('+')) number = '+' + number;

        if(sockGlobal) await sockGlobal.end();

        if(!fs.existsSync('./temp')) fs.mkdirSync('./temp');
        const { state, saveCreds } = await useMultiFileAuthState('./temp');

        sockGlobal = makeWASocket({
            logger: pino({level:'silent'}),
            auth: state,
            browser:['Chrome (Linux)','Chrome','20.0.04']
        });
        sockGlobal.ev.on('creds.update', saveCreds);

        sockGlobal.ev.on('connection.update', (u) => {
            if(u.connection === 'open') console.log('✅ LOGGED IN VIA PAIR');
        });

        if(!state.creds.registered) {
            await delay(2000);
            let code = await sockGlobal.requestPairingCode(number);
            code = code?.match(/.{1,4}/g)?.join('-');
            res.json({ code });
        } else { 
            res.json({error: 'Already connected'}) 
        }
    } catch(e) { 
        res.json({error: 'Error. Number check karanna +94xxx'}) 
    }
});

export default router;
