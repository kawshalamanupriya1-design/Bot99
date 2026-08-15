import express from "express";
import { default as makeWASocket, useMultiFileAuthState, delay } from "@whiskeysockets/baileys";
import pino from "pino";
import fs from "fs";

const router = express.Router();
let sockGlobal = null;

router.get("/", async (req, res) => {
    try {
        let number = req.query.number;
        if(!number) return res.status(400).json({error: 'Number danna'});
        
        // + nathi nam add karanna
        if(!number.startsWith('+')) number = '+' + number;

        if(sockGlobal) {
            try { await sockGlobal.end() } catch(e){}
            sockGlobal = null
        }

        if(!fs.existsSync('./temp')) fs.mkdirSync('./temp');
        const { state, saveCreds } = await useMultiFileAuthState('./temp');

        sockGlobal = makeWASocket({
            logger: pino({level:'silent'}),
            auth: state,
            browser:['Chrome (Linux)','Chrome','20.0.04'],
            markOnlineOnConnect: false
        });
        
        sockGlobal.ev.on('creds.update', saveCreds);

        sockGlobal.ev.on('connection.update', (u) => {
            if(u.connection === 'open') console.log('✅ LOGGED IN VIA PAIR');
            if(u.connection === 'close') sockGlobal = null
        });

        await delay(3000); // Baileys ready wenakan wait

        if(!state.creds.registered) {
            let code = await sockGlobal.requestPairingCode(number);
            code = code?.match(/.{1,4}/g)?.join('-');
            return res.json({ code });
        } else { 
            return res.json({error: 'Already connected. /temp folder delete karanna'}) 
        }
    } catch(e) { 
        console.log(e)
        res.status(500).json({error: 'Error. Number: +94710189823 wage danna'}) 
    }
});

export default router;
