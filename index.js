const express = require('express')
const QRCode = require('qrcode')
const { default: makeWASocket, useMultiFileAuthState, delay, DisconnectReason } = require('@whiskeysockets/baileys')
const pino = require('pino')
const fs = require('fs')
const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())
app.use(express.static(__dirname))

let qr = null

// ========== QR API ==========
app.get('/qr', async (req, res) => {
    if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
    const { state, saveCreds } = await useMultiFileAuthState('./temp')

    const sock = makeWASocket({
        logger: pino({level:'silent'}),
        auth: state,
        browser:['Chrome (Linux)','Chrome','20.0.04'],
        printQRInTerminal: false
    })

    sock.ev.on('creds.update', saveCreds)

    sock.ev.on('connection.update', async (update) => {
        const { connection, qr: qrCode } = update
        if(qrCode) {
            qr = await QRCode.toDataURL(qrCode)
        }
        if(connection === 'open') {
            qr = null
            console.log('✅ Bot Connected')
        }
        if(connection === 'close') {
            fs.rmSync('./temp', { recursive: true, force: true })
        }
    })
    res.json({ qr: qr })
})

// ========== PAIR CODE API ==========
app.post('/pair', async (req, res) => {
    let number = req.body.number
    if(!number) return res.json({error: 'Number required'})

    if(!number.startsWith('+')) number = '+' + number

    if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
    const { state, saveCreds } = await useMultiFileAuthState('./temp')

    const sock = makeWASocket({
        logger: pino({level:'silent'}),
        auth: state,
        browser:['Chrome (Linux)','Chrome','20.0.04']
    })

    sock.ev.on('creds.update', saveCreds)

    if(!state.creds.registered) {
        await delay(3000)
        try {
            let code = await sock.requestPairingCode(number)
            code = code?.match(/.{1,4}/g)?.join('-') || code
            res.json({ code })
        } catch(e) {
            console.log("Pair Error:", e)
            res.json({ error: 'Invalid number. Try again' })
        } finally {
            await sock.end()
            setTimeout(() => fs.rmSync('./temp', { recursive: true, force: true }), 2000)
        }
    }
})

// ========== BOT ==========
async function startBot() {
    if(!fs.existsSync('./temp')) fs.mkdirSync('./temp')
    const { state, saveCreds } = await useMultiFileAuthState('./temp')
    const sock = makeWASocket({
        logger: pino({level:'silent'}),
        auth: state,
        browser:['Chrome (Linux)','Chrome','20.0.04']
    })
    sock.ev.on('creds.update', saveCreds)
    sock.ev.on('connection.update', (update) => {
        const { connection } = update
        if(connection === 'open') console.log('✅ Bot Connected')
        if(connection === 'close') fs.rmSync('./temp', { recursive: true, force: true })
    })
    console.log('Bot Starting...')
}
setTimeout(startBot, 5000)

app.listen(PORT, () => console.log(`Web: http://0.0.0.0:${PORT}`))
