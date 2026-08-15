import express from "express";
import QRCode from "qrcode";
import { default as makeWASocket, useMultiFileAuthState } from "@whiskeysockets/baileys";
import pino from "pino";
import fs from "fs";

const router = express.Router();
let sockGlobal = null;
let qr = null;

router.get("/", async (req, res) => {
    try {
        if(sockGlobal) return res.json({ qr: qr });

        if(!fs.existsSync('./temp')) fs.mkdirSync('./temp');
        const { state, saveCreds } = await useMultiFileAuthState('./temp');

        sockGlobal = makeWASocket({
            logger: pino({level:'silent'}),
            auth: state,
            browser:['Chrome (Linux)','Chrome','20.0.04'],
            printQRInTerminal: false
        });

        sockGlobal.ev.on('creds.update', saveCreds);
        sockGlobal.ev.on('connection.update', async (u) => {
            const { connection, qr: qrCode } = u;
            if(qrCode) qr = await QRCode.toDataURL(qrCode);
            if(connection === 'open') { 
                qr = null; 
                console.log('✅ LOGGED IN VIA QR');
            }
            if(connection === 'close') qr = null;
        });
        setTimeout(() => res.json({ qr: qr }), 2000);
    } catch(e) { res.json({error: e.message}) }
});

export default router;
